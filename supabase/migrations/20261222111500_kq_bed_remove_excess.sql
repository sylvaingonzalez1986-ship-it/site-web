BEGIN;
SET LOCAL lock_timeout='5s';

-- A separate bulk operation, preserving the existing single-resident and legacy
-- index correction routes. Capacity is a game index, not a census. The bulk
-- operation removes a proportional share of observed agents, always preserving
-- at least one, and brings only the selected index back to its capacity.
DO $apply$
DECLARE fn regprocedure:='public.kq_medium_before_pbi_withdrawal(uuid,uuid,jsonb)'::regprocedure;
 body text:=pg_get_functiondef(fn); a text; b text;
BEGIN
 IF position('bulk_excess boolean' in body)>0 THEN RETURN; END IF;
 FOR a,b IN SELECT * FROM (VALUES
 ($s$vacated boolean; worm boolean:=family IN$s$,
  $s$bulk_excess boolean:=p_command->>'action'='bed-fauna-remove-excess';
 idx text; capacity int; points int; live_count int; keep_count int; excess_state jsonb;
 vacated boolean; worm boolean:=family IN$s$),
 ($s$IF p_command->>'action' IS DISTINCT FROM 'bed-fauna-relocate-one' THEN$s$,
  $s$IF p_command->>'action' IS DISTINCT FROM 'bed-fauna-relocate-one' AND NOT coalesce(bulk_excess,false) THEN$s$),
 ($s$OR jsonb_typeof(p_command->'individualId') IS DISTINCT FROM 'number'
  OR id_text !~ '^[1-9][0-9]{0,9}$'
  OR p_command-ARRAY['action','zoneId','expectedRevision','kind','individualId']<>'{}'::jsonb$s$,
  $s$OR (bulk_excess AND (family NOT IN ('epigeic','springtails','woodlice')
       OR p_command-ARRAY['action','zoneId','expectedRevision','kind','expectedRemoval']<>'{}'::jsonb
       OR jsonb_typeof(p_command->'expectedRemoval') IS DISTINCT FROM 'number'))
  OR (NOT bulk_excess AND (jsonb_typeof(p_command->'individualId') IS DISTINCT FROM 'number'
       OR id_text !~ '^[1-9][0-9]{0,9}$'
       OR p_command-ARRAY['action','zoneId','expectedRevision','kind','individualId']<>'{}'::jsonb))$s$),
 ($s$ IF (SELECT count(*) FROM jsonb_array_elements(prior->'animals') a$s$,
  $s$ IF bulk_excess THEN
  idx:=CASE WHEN family='epigeic' THEN 'worms' ELSE family END;
  excess_state:=public.kq_bed_colony_benefits(b,at_time)->idx;
  capacity:=(excess_state->>'capacity')::int;
  points:=(excess_state->>'points')::int;
  SELECT count(*)::int INTO live_count FROM jsonb_array_elements(prior->'animals') a
   WHERE coalesce((a->>'health')::int,0)>0;
  IF excess_state->>'status' IS DISTINCT FROM 'excess' OR points<=capacity
     OR capacity IS NULL OR points IS NULL OR live_count<1
   THEN RAISE EXCEPTION 'kq_bed_no_colony_excess'; END IF;
  keep_count:=greatest(1,least(live_count-1,floor(live_count::numeric*capacity/points)::int));
  IF p_command->'expectedRemoval' IS DISTINCT FROM to_jsonb(live_count-keep_count) THEN
   RAISE EXCEPTION 'kq_bed_plan_changed'; END IF;
  SELECT jsonb_agg(a ORDER BY i) INTO keep
   FROM jsonb_array_elements(prior->'animals') WITH ORDINALITY t(a,i)
   WHERE coalesce((a->>'health')::int,0)<=0 OR (a->>'id')::int IN (
    SELECT (v->>'id')::int FROM jsonb_array_elements(prior->'animals') q(v)
     WHERE coalesce((v->>'health')::int,0)>0 ORDER BY (v->>'id')::int LIMIT keep_count
   );
  vacated:=false;
 ELSE
 IF (SELECT count(*) FROM jsonb_array_elements(prior->'animals') a$s$),
 ($s$ -- Keep the family serial, births and deaths.$s$,
  $s$ END IF;
 -- Keep the family serial, births and deaths.$s$),
 ($s$PERFORM public.kq_player_work_charge_at(p_user_id,.5,at_time);$s$,
  $s$PERFORM public.kq_player_work_charge_at(p_user_id,CASE WHEN bulk_excess THEN 1 ELSE .5 END,at_time);$s$),
 ($s$worm_points=CASE WHEN vacated THEN 0 ELSE greatest(1,worm_points-1) END$s$,
  $s$worm_points=CASE WHEN bulk_excess THEN capacity WHEN vacated THEN 0 ELSE greatest(1,worm_points-1) END$s$),
 ($s$spring_points=CASE WHEN vacated THEN 0 ELSE greatest(1,spring_points-1) END$s$,
  $s$spring_points=CASE WHEN bulk_excess THEN capacity WHEN vacated THEN 0 ELSE greatest(1,spring_points-1) END$s$),
 ($s$woodlouse_points=CASE WHEN vacated THEN 0 ELSE greatest(1,woodlouse_points-1) END$s$,
  $s$woodlouse_points=CASE WHEN bulk_excess THEN capacity WHEN vacated THEN 0 ELSE greatest(1,woodlouse_points-1) END$s$)
 ) changes(old_sql,new_sql) LOOP
  IF length(body)-length(replace(body,a,''))<>length(a) THEN RAISE EXCEPTION 'kq_bed_remove_excess_drift: %',a; END IF;
  body:=replace(body,a,b);
 END LOOP;
 EXECUTE body;
END $apply$;

DO $apply$
DECLARE fn regprocedure:='public.kq_bed_log_receipt()'::regprocedure; body text:=pg_get_functiondef(fn);
 a text:=$s$  WHEN 'bed-relocate-fauna' THEN k:='relocate';$s$;
 b text:=$s$  WHEN 'bed-relocate-fauna' THEN k:='relocate';
  WHEN 'bed-fauna-remove-excess' THEN k:='relocate'; detail:=(NEW.command->>'kind')||':excess';$s$;
BEGIN
 IF position(b in body)>0 THEN RETURN; END IF;
 IF length(body)-length(replace(body,a,''))<>length(a) THEN RAISE EXCEPTION 'kq_bed_remove_excess_log_drift'; END IF;
 EXECUTE replace(body,a,b);
END $apply$;

-- Advertise only after this migration is present.
DO $apply$
BEGIN
 IF to_regprocedure('public.kq_living_bed_snapshot_before_excess(uuid)') IS NULL THEN
  ALTER FUNCTION public.kq_living_bed_snapshot(uuid) RENAME TO kq_living_bed_snapshot_before_excess;
 END IF;
END $apply$;
CREATE OR REPLACE FUNCTION public.kq_living_bed_snapshot(p_user uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT public.kq_living_bed_snapshot_before_excess(p_user)||jsonb_build_object('faunaBulkRemoval',true)
$$;
REVOKE ALL ON FUNCTION public.kq_living_bed_snapshot_before_excess(uuid),public.kq_living_bed_snapshot(uuid)
 FROM PUBLIC,anon,authenticated,service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
