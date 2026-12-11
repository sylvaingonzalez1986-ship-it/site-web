BEGIN;

-- Reuse the care calculation's active area, not the footprint on a draft plan.
-- Only add two keys to existing JSON projections. Signatures, grants and
-- dispatch/settlement logic are untouched. Fail rather than patch a stale body.
DO $migration$
DECLARE
 body text;
 anchor constant text := $anchor$'zoneId',n.zone_id,'runId',n.run_id,'waterPercent',n.water,'targetPercent',n.target,$anchor$;
BEGIN
 body := pg_get_functiondef('public.kq_warehouse_care_snapshot(uuid,jsonb,timestamptz)'::regprocedure);
 IF (length(body)-length(replace(body,anchor,'')))/length(anchor) <> 1 THEN
   RAISE EXCEPTION 'kq_irrigation_queue_care_shape_changed';
 END IF;
 EXECUTE replace(body,anchor,anchor||'''activeAreaM2'',n.area,');
END;
$migration$;

DO $migration$
DECLARE
 body text;
 anchor constant text := $anchor$'startsAt',starts_at,'endsAt',ends_at,'reason',reason,'status',CASE$anchor$;
BEGIN
 body := pg_get_functiondef('public.kq_irrigation_snapshot(uuid,jsonb,timestamptz)'::regprocedure);
 IF (length(body)-length(replace(body,anchor,'')))/length(anchor) <> 1 THEN
   RAISE EXCEPTION 'kq_irrigation_queue_cycle_shape_changed';
 END IF;
 EXECUTE replace(body,anchor,'''kind'',kind,'||anchor);
END;
$migration$;

COMMIT;
