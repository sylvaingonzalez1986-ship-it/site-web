BEGIN;

-- All live crops use the game's living soil. Containers are saved by zone.
-- Only the shallow tray and the identified 20 L pot have an explicit volume
-- or depth in the catalogue. Unknown containers retain the standard curve.
CREATE FUNCTION public.kq_irrigation_water_percent(level numeric,anchor_at timestamptz,stage int,
 at_time timestamptz,run_state jsonb,zone_id text)
RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 WITH container AS (
  SELECT z->'optionCodes' AS options FROM jsonb_array_elements(run_state#>'{warehouse,zones}') z
  WHERE z->>'id'=zone_id
 ), factor AS (
  SELECT coalesce((SELECT CASE WHEN options ? 'SIM-SUBSTRATE-01' THEN 1.15
    WHEN options ? 'SIM-SUBSTRATE-03' THEN 0.90 ELSE 1 END FROM container),1) AS rate
 )
 SELECT public.kq_warehouse_water_percent(level,anchor_at,stage,
  anchor_at + (at_time-anchor_at)*rate::double precision) FROM factor;
$$;
REVOKE ALL ON FUNCTION public.kq_irrigation_water_percent(numeric,timestamptz,int,timestamptz,jsonb,text)
 FROM PUBLIC,anon,authenticated,service_role;

DO $migration$
DECLARE definition text;
 old_read text := $s$public.kq_warehouse_water_percent(r.warehouse_water_percent,coalesce(r.warehouse_water_at,r.started_at),
   coalesce((leader.state->>'stageIndex')::int,0),p_at)$s$;
 new_read text := $s$public.kq_irrigation_water_percent(r.warehouse_water_percent,coalesce(r.warehouse_water_at,r.started_at),
   coalesce((leader.state->>'stageIndex')::int,0),p_at,r.state,r.warehouse_zone_id)$s$;
 instant text;
 old_stage text;
BEGIN
 definition:=replace(pg_get_functiondef('public.kq_warehouse_care_needs(uuid,timestamptz)'::regprocedure),chr(13),'');
 IF strpos(definition,old_read)=0 THEN RAISE EXCEPTION 'irrigation needs definition changed'; END IF;
 EXECUTE replace(definition,old_read,new_read);
 definition:=pg_get_functiondef('public.kq_warehouse_water_before_stage()'::regprocedure);
 FOREACH instant IN ARRAY ARRAY['work_time','at'] LOOP
  old_stage:='public.kq_warehouse_water_percent(level,level_at,old_stage,'||instant||')';
  IF strpos(definition,old_stage)=0 THEN RAISE EXCEPTION 'irrigation stage definition changed'; END IF;
  definition:=replace(definition,old_stage,'public.kq_irrigation_water_percent(level,level_at,old_stage,'||instant||',OLD.state,OLD.warehouse_zone_id)');
 END LOOP;
 EXECUTE definition;
END $migration$;
COMMIT;
