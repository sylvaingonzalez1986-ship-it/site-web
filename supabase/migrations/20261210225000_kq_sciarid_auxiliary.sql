BEGIN;

-- Incoming charges use the existing serialised reserve and purchase receipt.
-- Arrival is 48 game hours; shelf life starts on arrival, not on purchase.
ALTER TABLE public.kq_warehouse_live_batches ADD COLUMN available_from timestamptz;
ALTER TABLE public.kq_warehouse_live_batches
 DROP CONSTRAINT kq_warehouse_live_batches_code_check,
 ADD CONSTRAINT kq_warehouse_live_batches_code_check CHECK(code IN
 ('CARE-APHIDIUS','CARE-PHYTOSEIULUS','CARE-SWIRSKII','CARE-ORIUS','CARE-CHRYSOPERLA','CARE-COCCINELLA','CARE-STRATIOLAELAPS'));

CREATE FUNCTION public.kq_warehouse_incoming_live_units(p_user uuid,p_code text,p_at timestamptz)
RETURNS int8multirange LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT coalesce(range_agg(int8range(first_unit,end_unit)),'{}'::int8multirange)
 FROM public.kq_warehouse_live_batches WHERE user_id=p_user AND code=p_code AND available_from>p_at;
$$;

CREATE FUNCTION public.kq_warehouse_next_live_delivery(p_user uuid,p_code text,p_at timestamptz)
RETURNS timestamptz LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT min(available_from) FROM public.kq_warehouse_live_batches
 WHERE user_id=p_user AND code=p_code AND available_from>p_at;
$$;
REVOKE ALL ON FUNCTION public.kq_warehouse_incoming_live_units(uuid,text,timestamptz),
 public.kq_warehouse_next_live_delivery(uuid,text,timestamptz) FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.kq_warehouse_record_live_batch() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE first_unit bigint:=CASE WHEN TG_OP='UPDATE' THEN OLD.issued ELSE 0 END;
 placed_at timestamptz:=clock_timestamp(); delivery_at timestamptz;
BEGIN
 IF NEW.code IN ('CARE-APHIDIUS','CARE-PHYTOSEIULUS','CARE-SWIRSKII','CARE-ORIUS','CARE-CHRYSOPERLA','CARE-COCCINELLA','CARE-STRATIOLAELAPS')
  AND NEW.issued>first_unit THEN
  IF NEW.code='CARE-STRATIOLAELAPS' THEN
   -- Santé uses one full game day per 14,400 legacy seconds, then x3.
   delivery_at:=public.kq_game_elapsed_deadline(placed_at,2*14400,public.rpc_kq_incident_clock_cutover());
  END IF;
  INSERT INTO public.kq_warehouse_live_batches(user_id,code,first_unit,end_unit,use_by,available_from)
  VALUES(NEW.user_id,NEW.code,first_unit,NEW.issued,coalesce(delivery_at,placed_at)+interval '48 hours',delivery_at);
 END IF;
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.kq_warehouse_check_live_debit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE at_time timestamptz:=clock_timestamp();
BEGIN
 IF OLD.code IN ('CARE-APHIDIUS','CARE-PHYTOSEIULUS','CARE-SWIRSKII','CARE-ORIUS','CARE-CHRYSOPERLA','CARE-COCCINELLA','CARE-STRATIOLAELAPS')
  AND (OLD.remaining_units-NEW.remaining_units)&&(
    public.kq_warehouse_expired_live_units(OLD.user_id,OLD.code,at_time)
    +public.kq_warehouse_incoming_live_units(OLD.user_id,OLD.code,at_time)
  ) THEN
  RAISE EXCEPTION 'kq_preparation_reserved';
 END IF;
 RETURN NEW;
END $$;

DO $migration$
DECLARE entry record; body text;
BEGIN
 FOR entry IN SELECT * FROM (VALUES
 ('public.kq_supply_packs()'::regprocedure,
  $a$('CARE-TERRALBA-FRASS-N',490,10);$a$, $b$('CARE-TERRALBA-FRASS-N',490,10),('CARE-STRATIOLAELAPS',1490,5);$b$),
 ('public.kq_warehouse_preparation_catalog()'::regprocedure,
  $a$('CARE-TERRALBA-FRASS-N','Déjections de vers de farine · 100 g')$a$,
  $b$('CARE-TERRALBA-FRASS-N','Déjections de vers de farine · 100 g'),('CARE-STRATIOLAELAPS','Stratiolaelaps scimitus')$b$),
 ('public.kq_care_pbi_pests(text)'::regprocedure,
  $a$ELSE ARRAY[]::TEXT[] END$a$, $b$WHEN 'CARE-STRATIOLAELAPS' THEN ARRAY['SCIARIDS'] ELSE ARRAY[]::TEXT[] END$b$),
 ('public.kq_supply_run_stock(uuid)'::regprocedure,
  $a$p.code IN ('CARE-TERRALBA-EPSOM','CARE-TERRALBA-K51','CARE-TERRALBA-GUANO-P','CARE-TERRALBA-FRASS-N')$a$,
  $b$p.code IN ('CARE-TERRALBA-EPSOM','CARE-TERRALBA-K51','CARE-TERRALBA-GUANO-P','CARE-TERRALBA-FRASS-N','CARE-STRATIOLAELAPS')$b$),
 ('public.kq_supply_free(uuid,timestamptz)'::regprocedure,
  $a$-public.kq_warehouse_expired_live_units(p_user,s.code,p_at)$a$,
  $b$-public.kq_warehouse_expired_live_units(p_user,s.code,p_at)
     -public.kq_warehouse_incoming_live_units(p_user,s.code,p_at)$b$),
 ('public.kq_warehouse_care_inventory(uuid,uuid)'::regprocedure,
  $a$'areaQuantity',square_metres,'zoneQuantities',zones) ORDER BY product)$a$,
  $b$'areaQuantity',square_metres,'zoneQuantities',zones)||jsonb_strip_nulls(jsonb_build_object(
    'deliveryAt',public.kq_warehouse_next_live_delivery(p_user,product,statement_timestamp()))) ORDER BY product)$b$),
 ('public.rpc_kq_warehouse_preparations(uuid)'::regprocedure,
  $a$'liveUseBy',b.use_by,$a$,
  $b$'liveUseBy',b.use_by,'deliveryAt',public.kq_warehouse_next_live_delivery(p_user_id,b.code,statement_timestamp()),$b$)
 ) changes(target,old_text,new_text) LOOP
   body:=replace(pg_get_functiondef(entry.target),chr(13),'');
   IF length(body)-length(replace(body,entry.old_text,''))<>length(entry.old_text) THEN
     RAISE EXCEPTION 'kq_sciarid_supply_drift: %',entry.target;
   END IF;
   EXECUTE replace(body,entry.old_text,entry.new_text);
 END LOOP;
END $migration$;

COMMIT;
