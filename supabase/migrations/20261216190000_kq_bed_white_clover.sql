BEGIN;
SET LOCAL lock_timeout='5s';

-- Fictional rule for the whole layer, not a measured straw thickness.
-- Earlier successful emergence means the living cover is above the straw.
CREATE FUNCTION public.kq_bed_clover_shaded(
 b public.kq_living_beds,p_at timestamptz,p_cut timestamptz
) RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT coalesce(b.mulch_code='straw' AND b.mulch_since<=p_at AND
  public.kq_game_elapsed_seconds(b.mulch_since,p_at,p_cut)*4 <
  public.kq_game_elapsed_seconds(b.mulch_since,b.mulch_until,p_cut),false)
$$;

DO $apply$
DECLARE body text; needle text; to_sql text; f regprocedure;
BEGIN
 FOR f,needle,to_sql IN SELECT fn::regprocedure,old_sql,new_sql FROM (VALUES
 ('public.kq_bed_companion_catalog(text)',
  $s$ END::jsonb$s$,
  $s$  WHEN 'white-clover' THEN '{"price":250,"growth":6,"flowerAt":59,"flowerEnd":92,"maxAge":160,"coverRate":100,"rootRate":85,"waterUse":4}'
 END::jsonb$s$),
 ('public.kq_medium_before_reinforce(uuid,uuid,jsonb)',
  $s$IF cfg IS NULL OR container IS NULL OR container NOT IN ('bed','pot')$s$,
  $s$IF cfg IS NULL OR container IS NULL OR container NOT IN ('bed','pot')
   OR (species='white-clover' AND container<>'bed')$s$),
 ('public.kq_living_bed_snapshot_before_fauna_placement(uuid)',
  $s$ARRAY['basil','alyssum','thyme','marigold']$s$,
  $s$ARRAY['basil','alyssum','thyme','marigold','white-clover']$s$),
 ('public.kq_living_bed_snapshot_before_fauna_placement(uuid)',
  $s$INTO plants FROM jsonb_array_elements(state->'plants') a$s$,
  $s$INTO plants FROM jsonb_array_elements(state->'plants') raw
   CROSS JOIN LATERAL (SELECT raw.value || CASE WHEN raw.value->>'species'='white-clover'
    AND raw.value->>'stage'='seedling' THEN jsonb_build_object('shadedByStraw',
     public.kq_bed_clover_shaded(b,statement_timestamp(),public.rpc_kq_game_clock_cutover())) ELSE '{}'::jsonb END AS a) plant$s$),
 ('public.kq_bed_companion_project(jsonb,timestamptz,public.kq_living_beds)',
  $s$IF a->>'stage'='senescent' OR age>=(cfg->>'maxAge')::int THEN$s$,
  $s$-- Roots share water with the other plants. Only the seedling is under the straw.
   IF a->>'species'='white-clover' AND a->>'stage'='seedling' AND public.kq_bed_clover_shaded(b,sample_at,cut) THEN
    grow:=least(2,grow);
   END IF;
   IF a->>'stage'='senescent' OR age>=(cfg->>'maxAge')::int THEN$s$)
 ) changes(fn,old_sql,new_sql)
 LOOP
  body:=replace(pg_get_functiondef(f),E'\r\n',E'\n');
  IF length(body)-length(replace(body,needle,''))<>length(needle)
   THEN RAISE EXCEPTION 'kq_clover_contract_drift: % / %',f,needle; END IF;
  EXECUTE replace(body,needle,to_sql);
 END LOOP;
END $apply$;

REVOKE ALL ON FUNCTION public.kq_bed_clover_shaded(public.kq_living_beds,timestamptz,timestamptz)
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
