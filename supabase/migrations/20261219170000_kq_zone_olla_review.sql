BEGIN;
SET LOCAL lock_timeout='5s';

-- Project the interval against the reserve it actually started with.
-- Debiting in a BEFORE trigger made the habitat read the remaining water
-- a second time and lost the final interval on deletion or transfer.
DROP TRIGGER zz_kq_zone_olla_settle ON public.kq_runs;
DROP FUNCTION public.kq_zone_olla_settle();

DO $review$
DECLARE
 body text:=pg_get_functiondef('public.kq_zone_olla_flow(public.kq_runs,numeric,timestamptz,int,timestamptz)'::regprocedure);
 needle text:='AND b.active_run=r.id';
BEGIN
 IF length(body)-length(replace(body,needle,''))<>length(needle) THEN
  RAISE EXCEPTION 'kq_zone_olla_flow_drift';
 END IF;
 -- The bed can be detached before the final habitat checkpoint. Its open
 -- history still identifies the crop and is closed by that checkpoint.
 EXECUTE replace(body,needle,$s$AND EXISTS(
  SELECT FROM public.kq_bed_habitat_history h
  WHERE h.user_id=b.user_id AND h.zone_id=b.zone_id AND h.run_id=r.id AND h.closed_at IS NULL
 )$s$);

 body:=pg_get_functiondef('public.kq_bed_habitat_checkpoint()'::regprocedure);
 needle:='UPDATE public.kq_bed_habitat_history SET slot=h.slot,';
 IF length(body)-length(replace(body,needle,''))<>length(needle) THEN
  RAISE EXCEPTION 'kq_zone_olla_checkpoint_drift';
 END IF;
 -- Reads leave the reservoir untouched. Settle once after projection and
 -- only at a true change of water anchor or at the end of cultivation.
 EXECUTE replace(body,needle,$s$
 IF (finish OR NEW.warehouse_water_at IS DISTINCT FROM OLD.warehouse_water_at)
    AND event_at>coalesce(OLD.warehouse_water_at,OLD.started_at) THEN
  UPDATE public.kq_zone_ollas AS jar SET remaining=greatest(0,jar.remaining-f.used_ml)
  FROM public.kq_zone_olla_flow(OLD,OLD.warehouse_water_percent,
   coalesce(OLD.warehouse_water_at,OLD.started_at),coalesce((OLD.state->>'stageIndex')::int,0),event_at) f
  WHERE jar.user_id=OLD.user_id AND jar.zone_id=OLD.warehouse_zone_id AND f.used_ml>0;
 END IF;
 $s$||needle);
END $review$;
REVOKE ALL ON FUNCTION public.kq_zone_olla_flow(public.kq_runs,numeric,timestamptz,int,timestamptz),
 public.kq_bed_habitat_checkpoint() FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
