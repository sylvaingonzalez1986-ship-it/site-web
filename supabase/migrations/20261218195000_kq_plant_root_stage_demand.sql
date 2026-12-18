BEGIN;
SET LOCAL lock_timeout='5s';

-- A dimensionless game coefficient, not a fertilization prescription.
-- Reuse the authoritative stage bilans; no new balance or secondary debit.
CREATE FUNCTION public.kq_plant_root_stage_demand(p_event jsonb,p_base integer)
RETURNS integer LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE
  WHEN jsonb_typeof(p_event->'rootDemandPermille')='number'
   AND p_event->>'rootDemandPermille' ~ '^(1000|[0-9]{3}|1[012][0-9]{2})$'
  THEN greatest(1, round(p_base::numeric * greatest(250,least(1250,(p_event->>'rootDemandPermille')::int)) / 1000)::int)
  ELSE p_base
 END
$$;
REVOKE ALL ON FUNCTION public.kq_plant_root_stage_demand(jsonb,integer) FROM PUBLIC,anon,authenticated,service_role;

DO $apply$
DECLARE body text; target text; a text; b text; hits integer;
BEGIN
 FOR target,a,b,hits IN SELECT * FROM (VALUES
 ('nitrogen','(ARRAY[2,6,8,7])[i+1]','public.kq_plant_root_stage_demand(e,(ARRAY[2,6,8,7])[i+1])',1),
 ('pk','(ARRAY[1,3,5,4])[i+1]','public.kq_plant_root_stage_demand(e,(ARRAY[1,3,5,4])[i+1])',2),
 ('pk','(ARRAY[1,4,6,6])[i+1]','public.kq_plant_root_stage_demand(e,(ARRAY[1,4,6,6])[i+1])',1),
 ('mg','(ARRAY[1,2,3,2])[i+1]','public.kq_plant_root_stage_demand(e,(ARRAY[1,2,3,2])[i+1])',1)
 ) edits(fn,search,repl,occurrences)
 LOOP
  target:='public.kq_root_'||target||'_checkpoint()';
  body:=pg_get_functiondef(target::regprocedure);
  IF length(body)-length(replace(body,a,''))<>length(a)*hits
  THEN RAISE EXCEPTION 'kq_plant_root_stage_demand_drift: % / %',target,a; END IF;
  EXECUTE replace(body,a,b);
 END LOOP;
END $apply$;
COMMIT;
