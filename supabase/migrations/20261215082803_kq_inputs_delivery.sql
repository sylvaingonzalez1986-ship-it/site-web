BEGIN;

-- Existing live batches track both arrivals and, only for living auxiliaries,
-- expiry. Extend delivery to the remaining care consumables; no historical
-- batches or existing stock are rewritten. Keep existing product prices,
-- purchase keys, and the shared stock lock.
ALTER TABLE public.kq_warehouse_live_batches
 DROP CONSTRAINT kq_warehouse_live_batches_code_check,
 ADD CONSTRAINT kq_warehouse_live_batches_code_check CHECK(code IN
 ('CARE-APHIDIUS','CARE-PHYTOSEIULUS','CARE-SWIRSKII','CARE-ORIUS','CARE-CHRYSOPERLA','CARE-COCCINELLA','CARE-STRATIOLAELAPS',
  'CARE-IRON','CARE-TERRALBA-EPSOM','CARE-TERRALBA-K51','CARE-TERRALBA-GUANO-P','CARE-TERRALBA-FRASS-N',
  'CARE-COMPOST-TEA','CARE-ORGANIC-FEED','CARE-SEAWEED','CARE-SHADE','CARE-BLUE-TRAPS'));

CREATE OR REPLACE FUNCTION public.kq_warehouse_record_live_batch() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE first_unit bigint:=CASE WHEN TG_OP='UPDATE' THEN OLD.issued ELSE 0 END;
 placed_at timestamptz:=clock_timestamp(); delivery_at timestamptz;
 live_product boolean:=NEW.code IN ('CARE-APHIDIUS','CARE-PHYTOSEIULUS','CARE-SWIRSKII','CARE-ORIUS','CARE-CHRYSOPERLA','CARE-COCCINELLA','CARE-STRATIOLAELAPS');
 delayed_input boolean:=NEW.code IN ('CARE-IRON','CARE-TERRALBA-EPSOM','CARE-TERRALBA-K51','CARE-TERRALBA-GUANO-P','CARE-TERRALBA-FRASS-N',
  'CARE-COMPOST-TEA','CARE-ORGANIC-FEED','CARE-SEAWEED','CARE-SHADE','CARE-BLUE-TRAPS');
BEGIN
 IF (live_product OR delayed_input) AND NEW.issued>first_unit THEN
  IF delayed_input OR NEW.code='CARE-STRATIOLAELAPS' THEN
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
   'CARE-IRON','CARE-TERRALBA-EPSOM','CARE-TERRALBA-K51','CARE-TERRALBA-GUANO-P','CARE-TERRALBA-FRASS-N',
  'CARE-COMPOST-TEA','CARE-ORGANIC-FEED','CARE-SEAWEED','CARE-SHADE','CARE-BLUE-TRAPS')
  AND (OLD.remaining_units-NEW.remaining_units)&&(
    public.kq_warehouse_expired_live_units(OLD.user_id,OLD.code,at_time)
    +public.kq_warehouse_incoming_live_units(OLD.user_id,OLD.code,at_time)
  ) THEN
  RAISE EXCEPTION 'kq_preparation_reserved';
 END IF;
 RETURN NEW;
END $$;

DO $migration$
DECLARE body text:=replace(pg_get_functiondef('public.kq_supply_run_stock(uuid)'::regprocedure),chr(13),'');
 anchor text:=$a$p.code IN ('CARE-TERRALBA-EPSOM','CARE-TERRALBA-K51','CARE-TERRALBA-GUANO-P','CARE-TERRALBA-FRASS-N','CARE-STRATIOLAELAPS','CARE-IRON')$a$;
 replacement text:=$b$p.code IN ('CARE-TERRALBA-EPSOM','CARE-TERRALBA-K51','CARE-TERRALBA-GUANO-P','CARE-TERRALBA-FRASS-N','CARE-STRATIOLAELAPS','CARE-IRON',
    'CARE-COMPOST-TEA','CARE-ORGANIC-FEED','CARE-SEAWEED','CARE-SHADE','CARE-BLUE-TRAPS')$b$;
BEGIN
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN
   RAISE EXCEPTION 'kq_inputs_delivery_stock_definition_changed';
 END IF;
 EXECUTE replace(body,anchor,replacement);
END $migration$;

COMMIT;
