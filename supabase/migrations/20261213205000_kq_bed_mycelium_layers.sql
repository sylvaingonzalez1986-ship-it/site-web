BEGIN;
ALTER TABLE public.kq_bed_habitat_history ADD COLUMN mycelium smallint[];

-- Colonized litière by depth, 0..24 gameplay units, not biomass. Spread uses
-- the prior state of the adjacent layer, not a simultaneous artificial jump.
CREATE FUNCTION public.kq_bed_mycelium_step(previous smallint[], w int[], food boolean,p_ticks int,p_dry boolean)
RETURNS smallint[] LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE old smallint[]:=coalesce(previous,ARRAY[0,0,0]::smallint[]); next_levels smallint[]:=old;
 i int; growth int; steps int:=greatest(0,least(p_ticks,10000000));
BEGIN
 IF NOT p_dry AND steps<>1 THEN RAISE EXCEPTION 'Mycelium wet simulation requires individual ticks'; END IF;
 FOR i IN 1..3 LOOP
  IF p_dry THEN next_levels[i]:=greatest(0,old[i]-steps*2);
  ELSE
   growth:=CASE WHEN NOT food OR w[i] NOT BETWEEN 42 AND 88 THEN -1
    WHEN i=1 THEN 3 WHEN i=2 AND old[1]>=8 THEN 2 WHEN i=3 AND old[2]>=9 THEN 1 ELSE 0 END;
   next_levels[i]:=greatest(0,least(24,old[i]+growth));
  END IF;
 END LOOP;
 RETURN next_levels;
END $$;

CREATE FUNCTION public.kq_bed_mycelium_advance(
 h public.kq_bed_habitat_history,b public.kq_living_beds,p_at timestamptz,p_steps int,p_dry boolean
) RETURNS public.kq_bed_habitat_history LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE w int[]; food boolean; cut timestamptz:=public.rpc_kq_game_clock_cutover();
BEGIN
 IF h.pockets IS NULL THEN RETURN h; END IF;
 IF h.mycelium IS NULL AND (b.mulch_code IS NULL OR b.mulch_code NOT IN ('residues','leaves','straw','chips')) THEN RETURN h; END IF;
 SELECT array_agg(value::int ORDER BY i) INTO w FROM jsonb_array_elements_text(h.pockets->'water') WITH ORDINALITY p(value,i);
 food:=NOT p_dry AND b.mulch_since<p_at AND public.kq_bed_mulch_covered(b,p_at)
      AND b.mulch_code IN ('residues','leaves','straw','chips')
      AND CASE WHEN b.mulch_reactive THEN h.mulch_work_since IS DISTINCT FROM b.mulch_since OR
       h.mulch_work*5400::numeric<public.kq_game_elapsed_seconds(b.mulch_since,b.mulch_until,cut)*.80
       ELSE p_at<coalesce(b.mulch_breakdown_until,b.mulch_until) END;
 h.mycelium:=public.kq_bed_mycelium_step(h.mycelium,w,coalesce(food,false),p_steps,p_dry);
 RETURN h;
END $$;

DO $apply$
DECLARE fn text; body text; a text; b text; patch jsonb;
BEGIN
 FOR fn,patch IN SELECT * FROM (VALUES
 ('public.kq_bed_habitat_project(public.kq_bed_habitat_history,public.kq_runs,int,timestamptz)',jsonb_build_array(
  jsonb_build_array('h.water_last:=round(water);h.air_last:=public.kq_bed_habitat_air(p_structure,water);', $s$
   h:=public.kq_bed_mycelium_advance(h,b,public.kq_game_elapsed_deadline(h.since,terminal*21600::numeric,cut),terminal-i+1,true);
   h.water_last:=round(water);h.air_last:=public.kq_bed_habitat_air(p_structure,water);$s$),
  jsonb_build_array('h.water_last:=round(water);h.air_last:=air_index;h.slot:=i;', $s$
   h:=public.kq_bed_mycelium_advance(h,b,sample_at,1,water<42);
   h.water_last:=round(water);h.air_last:=air_index;h.slot:=i;$s$),
  jsonb_build_array('ELSE 4 END', 'WHEN h.mycelium IS NOT NULL AND h.mycelium[1]+h.mycelium[2]=0 THEN 3 ELSE 4 END'))),
 ('public.kq_bed_rest_project(public.kq_bed_habitat_history,public.kq_living_beds,timestamptz)',jsonb_build_array(
  jsonb_build_array('(h.worm_life IS NULL AND h.arthropod_life IS NULL)','(h.worm_life IS NULL AND h.arthropod_life IS NULL AND h.mycelium IS NULL)'),
  jsonb_build_array('h.water_last:=0;h.air_last:=', $s$
   h:=public.kq_bed_mycelium_advance(h,b,public.kq_game_elapsed_deadline(anchor_at,(target-anchor_slot)*21600::numeric,cut),target-i+1,true);
   h.water_last:=0;h.air_last:=$s$),
  jsonb_build_array('h.water_last:=water;h.air_last:=air_index;h.rest_slot:=i;', $s$
   h:=public.kq_bed_mycelium_advance(h,b,sample_at,1,water<42);
   h.water_last:=water;h.air_last:=air_index;h.rest_slot:=i;$s$),
  jsonb_build_array('ELSE 4+(CASE WHEN','ELSE (CASE WHEN h.mycelium IS NOT NULL AND h.mycelium[1]+h.mycelium[2]=0 THEN 3 ELSE 4 END)+(CASE WHEN'))),
 ('public.kq_bed_habitat_checkpoint()',jsonb_build_array(
  jsonb_build_array('arthropod_life=h.arthropod_life,','arthropod_life=h.arthropod_life,mycelium=h.mycelium,'))),
 ('public.kq_bed_gallery_before_care()',jsonb_build_array(
  jsonb_build_array('arthropod_life=h.arthropod_life','arthropod_life=h.arthropod_life,mycelium=h.mycelium'))),
 ('public.kq_bed_rest_checkpoint(public.kq_living_beds,timestamptz)',jsonb_build_array(
  jsonb_build_array('(worm_life IS NOT NULL OR arthropod_life IS NOT NULL)',
    '(worm_life IS NOT NULL OR arthropod_life IS NOT NULL OR mycelium IS NOT NULL)'),
  jsonb_build_array('arthropod_life=h.arthropod_life,','arthropod_life=h.arthropod_life,mycelium=h.mycelium,'))),
 ('public.kq_bed_habitat_summary(public.kq_living_beds,timestamptz)',jsonb_build_array(
  jsonb_build_array($s$'arthropodLife',h.arthropod_life,$s$,$s$'arthropodLife',h.arthropod_life,'mycelium',h.mycelium,$s$),
  jsonb_build_array('OR h.arthropod_life IS NOT NULL) THEN h.rest_slot','OR h.arthropod_life IS NOT NULL OR h.mycelium IS NOT NULL) THEN h.rest_slot'),
  jsonb_build_array('OR h.arthropod_life IS NOT NULL) THEN 30*b.area','OR h.arthropod_life IS NOT NULL OR h.mycelium IS NOT NULL) THEN 30*b.area'))),
 ('public.kq_medium_before_arthropod_reseed(uuid,uuid,jsonb)',jsonb_build_array(
  jsonb_build_array('OR arthropod_life IS NOT NULL) AND water_last','OR arthropod_life IS NOT NULL OR mycelium IS NOT NULL) AND water_last'))),
 ('public.kq_living_bed_snapshot(uuid)',jsonb_build_array(
  jsonb_build_array('public.kq_player_work_day(p_user)::text','public.kq_player_work_day(p_user,statement_timestamp())::text'))),
 ('public.kq_bed_colony_benefits(public.kq_living_beds,timestamptz)',jsonb_build_array(
  jsonb_build_array($s$CASE WHEN NOT live.organic THEN 'absent'$s$,$s$CASE
   WHEN jsonb_typeof(h.summary->'mycelium')='array' THEN CASE
    WHEN NOT live.organic AND (h.summary->'mycelium')='[0,0,0]'::jsonb THEN 'absent'
    WHEN NOT live.organic OR h.summary->>'dryNow'='true' OR h.summary->>'airNow'='true' THEN 'slowed'
    WHEN (h.summary#>>'{mycelium,0}')::int>=8 THEN 'active' ELSE 'forming' END
   WHEN NOT live.organic THEN 'absent'$s$)))
 ) AS patches(target,changes)
 LOOP
  body:=pg_get_functiondef(fn::regprocedure);
  FOR a,b IN SELECT x->>0,x->>1 FROM jsonb_array_elements(patch) x LOOP
   IF length(body)-length(replace(body,a,''))<>length(a) THEN RAISE EXCEPTION 'kq_bed_mycelium_drift: % / %',fn,a; END IF;
   body:=replace(body,a,b);
  END LOOP;
  EXECUTE body;
 END LOOP;
END $apply$;
REVOKE ALL ON FUNCTION public.kq_bed_mycelium_step(smallint[],int[],boolean,int,boolean),
 public.kq_bed_mycelium_advance(public.kq_bed_habitat_history,public.kq_living_beds,timestamptz,int,boolean)
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
