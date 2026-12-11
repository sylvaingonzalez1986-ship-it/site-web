BEGIN;
-- Existing colonies gain galleries from rollout, never retroactively.
ALTER TABLE public.kq_living_beds ADD COLUMN worm_galleries_since timestamptz DEFAULT statement_timestamp();
ALTER TABLE public.kq_living_beds ALTER COLUMN worm_galleries_since DROP DEFAULT;

-- Fictional air-index points, earned over one game day. Galleries do not
-- change the soil recipe, water curve, or compensate for a flooded/dry bed.
CREATE FUNCTION public.kq_bed_worm_air(b public.kq_living_beds,p_water numeric,p_at timestamptz)
RETURNS int LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT CASE WHEN NOT b.worms OR b.worm_points=0 OR b.worm_galleries_since IS NULL
  OR p_water IS NULL OR p_water<42 OR p_water>=90 OR p_at<=b.worm_galleries_since THEN 0
 ELSE least(6,floor(6*public.kq_game_elapsed_seconds(b.worm_galleries_since,p_at,public.rpc_kq_game_clock_cutover())/86400)::int) END
$$;

DO $apply$
DECLARE body text; anchor text; replacements jsonb; change jsonb; target text;
BEGIN
 FOR target,replacements IN SELECT * FROM (VALUES
 ('public.kq_medium_before_bed_blends(uuid,uuid,jsonb)',jsonb_build_array(
  jsonb_build_array('WHERE id=zid AND NOT z.running;','WHERE id=zid AND (NOT z.running OR act=''bed-worms'');'),
  jsonb_build_array('IF b.zone_id IS NULL OR b.active_run IS NOT NULL OR p_command', 'IF b.zone_id IS NULL OR (b.active_run IS NOT NULL AND act<>''bed-worms'') OR p_command'),
  jsonb_build_array('IF b.care_due OR b.worms OR NOT public.kq_living_bed_worm_habitat(public.kq_bed_mulch_covered(b,now_at),b.mix) OR b.residue_units<2','IF b.care_due OR b.worms'),
  jsonb_build_array('b.worms:=true;','b.worms:=true; b.worm_galleries_since:=now_at;'),
  jsonb_build_array('springtails=b.springtails,worms=b.worms,residue_units=','springtails=b.springtails,worms=b.worms,worm_galleries_since=b.worm_galleries_since,residue_units=')
 )),
 ('public.kq_bed_habitat_project(public.kq_bed_habitat_history,public.kq_runs,int,timestamptz)',jsonb_build_array(
  jsonb_build_array('water numeric; air_index int;', 'water numeric; air_index int; b public.kq_living_beds%rowtype;'),
  jsonb_build_array('FOR i IN h.slot+1..terminal LOOP','SELECT * INTO b FROM public.kq_living_beds WHERE user_id=h.user_id AND zone_id=h.zone_id; FOR i IN h.slot+1..terminal LOOP'),
  jsonb_build_array('air_index:=public.kq_bed_habitat_air(p_structure,water);', 'air_index:=least(100,public.kq_bed_habitat_air(p_structure,water)+public.kq_bed_worm_air(b,water,sample_at));')
 )),
 ('public.kq_bed_habitat_summary(public.kq_living_beds,timestamptz)',jsonb_build_array(
  jsonb_build_array('water_now numeric; air_now int;', 'water_now numeric; air_now int; worm_air int;'),
  jsonb_build_array('air_now:=public.kq_bed_habitat_air(structure,water_now);','worm_air:=public.kq_bed_worm_air(b,water_now,p_at); air_now:=least(100,public.kq_bed_habitat_air(structure,water_now)+worm_air);'),
  jsonb_build_array('''airIndex'',air_now,','''airIndex'',air_now,''wormAirBonus'',worm_air,')
 ))
 ) AS patch(fn,changes)
 LOOP
  body:=pg_get_functiondef(target::regprocedure);
  FOR change IN SELECT value FROM jsonb_array_elements(replacements) LOOP
   anchor:=change->>0;
   IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN
    RAISE EXCEPTION 'kq_worm_air_migration_drift: % / %',target,anchor;
   END IF;
   body:=replace(body,anchor,change->>1);
  END LOOP;
  EXECUTE body;
 END LOOP;
END $apply$;

REVOKE ALL ON FUNCTION public.kq_bed_worm_air(public.kq_living_beds,numeric,timestamptz)
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
