BEGIN;

-- Reuse unit serials and idempotent purchase receipts. Delayed mineral and
-- solid amendments have no expiry; do not alter historical stock.
ALTER TABLE public.kq_warehouse_live_batches
 DROP CONSTRAINT kq_warehouse_live_batches_code_check,
 ADD CONSTRAINT kq_warehouse_live_batches_code_check CHECK(code IN
 ('CARE-APHIDIUS','CARE-PHYTOSEIULUS','CARE-SWIRSKII','CARE-ORIUS','CARE-CHRYSOPERLA','CARE-COCCINELLA','CARE-STRATIOLAELAPS',
  'CARE-IRON','CARE-TERRALBA-EPSOM','CARE-TERRALBA-K51','CARE-TERRALBA-GUANO-P','CARE-TERRALBA-FRASS-N'));

CREATE OR REPLACE FUNCTION public.kq_warehouse_record_live_batch() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE first_unit bigint:=CASE WHEN TG_OP='UPDATE' THEN OLD.issued ELSE 0 END;
 placed_at timestamptz:=clock_timestamp(); delivery_at timestamptz;
 live_product boolean:=NEW.code IN ('CARE-APHIDIUS','CARE-PHYTOSEIULUS','CARE-SWIRSKII','CARE-ORIUS','CARE-CHRYSOPERLA','CARE-COCCINELLA','CARE-STRATIOLAELAPS');
 deficiency_product boolean:=NEW.code IN ('CARE-IRON','CARE-TERRALBA-EPSOM','CARE-TERRALBA-K51','CARE-TERRALBA-GUANO-P','CARE-TERRALBA-FRASS-N');
BEGIN
 IF (live_product OR deficiency_product) AND NEW.issued>first_unit THEN
  IF deficiency_product OR NEW.code='CARE-STRATIOLAELAPS' THEN
   delivery_at:=public.kq_game_elapsed_deadline(placed_at,2*14400,public.rpc_kq_incident_clock_cutover());
  END IF;
  INSERT INTO public.kq_warehouse_live_batches(user_id,code,first_unit,end_unit,use_by,available_from)
  VALUES(NEW.user_id,NEW.code,first_unit,NEW.issued,CASE WHEN live_product
    THEN coalesce(delivery_at,placed_at)+interval '48 hours' ELSE 'infinity'::timestamptz END,delivery_at);
 END IF;
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.kq_warehouse_check_live_debit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE at_time timestamptz:=clock_timestamp();
BEGIN
 IF OLD.code IN ('CARE-APHIDIUS','CARE-PHYTOSEIULUS','CARE-SWIRSKII','CARE-ORIUS','CARE-CHRYSOPERLA','CARE-COCCINELLA','CARE-STRATIOLAELAPS',
   'CARE-IRON','CARE-TERRALBA-EPSOM','CARE-TERRALBA-K51','CARE-TERRALBA-GUANO-P','CARE-TERRALBA-FRASS-N')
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
 ('public.kq_supply_run_stock(uuid)'::regprocedure,
  $a$p.code IN ('CARE-TERRALBA-EPSOM','CARE-TERRALBA-K51','CARE-TERRALBA-GUANO-P','CARE-TERRALBA-FRASS-N','CARE-STRATIOLAELAPS')$a$,
  $b$p.code IN ('CARE-TERRALBA-EPSOM','CARE-TERRALBA-K51','CARE-TERRALBA-GUANO-P','CARE-TERRALBA-FRASS-N','CARE-STRATIOLAELAPS','CARE-IRON')$b$),
 ('public.rpc_kq_warehouse_preparations(uuid)'::regprocedure,
  $a$'liveUseBy',b.use_by,$a$,
  $b$'liveUseBy',nullif(b.use_by,'infinity'::timestamptz),$b$)
 ) changes(target,old_text,new_text) LOOP
   body:=replace(pg_get_functiondef(entry.target),chr(13),'');
   IF length(body)-length(replace(body,entry.old_text,''))<>length(entry.old_text) THEN
     RAISE EXCEPTION 'kq_deficiency_supply_drift: %',entry.target;
   END IF;
   EXECUTE replace(body,entry.old_text,entry.new_text);
 END LOOP;
END $migration$;

COMMIT;
