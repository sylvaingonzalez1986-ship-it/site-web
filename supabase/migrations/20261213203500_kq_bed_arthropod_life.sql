BEGIN;
ALTER TABLE public.kq_bed_habitat_history ADD COLUMN arthropod_life jsonb;

-- Small game cohorts, not literal field counts. Each agent has its own age,
-- health and current layer. Wet steps are individual; terminal drought folds.
CREATE FUNCTION public.kq_bed_arthropod_step(previous jsonb, kind text, water int[],
 food boolean, ticks int, dry_tail boolean)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE
 animals jsonb; current_animal jsonb; alive jsonb:='[]'; is_spring boolean:=kind='springtails';
 n int:=coalesce((previous->>'serial')::int,2);
 dead int:=coalesce((previous->>'deaths')::int,0);
 born int:=coalesce((previous->>'births')::int,0);
 maturity int; lifespan int; rhythm int; cooldown int;
 steps int:=greatest(0,least(ticks,10000000)); adults int:=0;
 id int; age int; health int; layer int; desired int; adjacent int; ideal int;
 score int[]; quality int; work text; spawn_layer int:=0;
BEGIN
 IF kind IS NULL OR kind NOT IN ('springtails','woodlice') OR (steps>1 AND NOT dry_tail) THEN
  RAISE EXCEPTION 'Invalid arthropod transition';
 END IF;
 maturity:=CASE WHEN is_spring THEN 8 ELSE 16 END;
 lifespan:=CASE WHEN is_spring THEN 70 ELSE 108 END;
 rhythm:=maturity+8;
 ideal:=CASE WHEN is_spring THEN 58 ELSE 66 END;
 cooldown:=greatest(0,coalesce((previous->>'cooldown')::int,rhythm)-steps);
 animals:=coalesce(previous->'animals',jsonb_build_array(
  jsonb_build_object('id',1,'age',maturity,'health',76,'layer',0),
  jsonb_build_object('id',2,'age',maturity+2,'health',72,'layer',1)));
 score:=ARRAY[-abs(water[1]-ideal)+CASE WHEN food THEN 16 ELSE 3 END,
              -abs(water[2]-ideal)+CASE WHEN is_spring THEN 9 ELSE 3 END,-abs(water[3]-ideal)-12];
 SELECT i-1 INTO spawn_layer FROM generate_series(1,3) i ORDER BY score[i] DESC,i LIMIT 1;
 FOR current_animal IN SELECT value FROM jsonb_array_elements(animals) LOOP
  id:=(current_animal->>'id')::int;
  age:=(current_animal->>'age')::int+steps;
  layer:=(current_animal->>'layer')::int;
  desired:=spawn_layer;
  adjacent:=layer+sign(desired-layer)::int;
  IF dry_tail THEN layer:=1;
  ELSIF score[adjacent+1]>score[layer+1]+(CASE WHEN id%2=0 THEN 5 ELSE 3 END)
  THEN layer:=adjacent; END IF;
  quality:=CASE WHEN dry_tail THEN CASE WHEN is_spring THEN -5 ELSE -3 END
   WHEN water[layer+1]<38 OR water[layer+1]>90 THEN -4
   WHEN food AND (layer=0 OR is_spring AND layer=1) THEN 3 ELSE -1 END;
  health:=least(100,(current_animal->>'health')::int+quality*steps);
  IF health<=0 OR age>=lifespan+(id%7)*3 THEN dead:=dead+1;CONTINUE; END IF;
  work:=CASE WHEN quality<0 THEN 'refuge' WHEN is_spring THEN 'litter' ELSE 'fragment' END;
  IF age>=maturity AND health>=65 AND quality>0 THEN adults:=adults+1; END IF;
  alive:=alive||jsonb_build_array(jsonb_build_object('id',id,'age',age,'layer',layer,
   'health',health,'stage',CASE WHEN age>=maturity THEN 'adult' ELSE 'juvenile' END,'activity',work));
 END LOOP;
 IF NOT dry_tail AND food AND adults>=2 AND cooldown=0
   AND jsonb_array_length(alive)<(CASE WHEN is_spring THEN 6 ELSE 5 END) THEN
  n:=n+1;born:=born+1;cooldown:=rhythm;
  alive:=alive||jsonb_build_array(jsonb_build_object('id',n,'age',0,'health',66,'layer',spawn_layer,
    'stage','juvenile','activity','refuge'));
 END IF;
 RETURN jsonb_build_object('animals',alive,'serial',n,'births',born,'deaths',dead,'cooldown',cooldown);
END $$;

CREATE FUNCTION public.kq_bed_arthropods_advance(
 h public.kq_bed_habitat_history,b public.kq_living_beds,p_at timestamptz,p_steps int,p_dry boolean
) RETURNS public.kq_bed_habitat_history LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE life jsonb:=coalesce(h.arthropod_life,'{}'); kind text; counts jsonb; w int[];
 cut timestamptz:=public.rpc_kq_game_clock_cutover(); food boolean;
BEGIN
 IF h.pockets IS NULL OR (h.arthropod_life IS NULL AND NOT b.springtails AND b.woodlouse_points=0) THEN RETURN h; END IF;
 SELECT array_agg(value::int ORDER BY i) INTO w FROM jsonb_array_elements_text(h.pockets->'water') WITH ORDINALITY p(value,i);
 food:=NOT p_dry AND b.mulch_since<p_at AND public.kq_bed_mulch_covered(b,p_at)
      AND b.mulch_code IN ('residues','leaves','straw','chips')
      AND CASE WHEN b.mulch_reactive THEN h.mulch_work_since IS DISTINCT FROM b.mulch_since OR
       h.mulch_work*5400::numeric<public.kq_game_elapsed_seconds(b.mulch_since,b.mulch_until,cut)*.80
       ELSE p_at<coalesce(b.mulch_breakdown_until,b.mulch_until) END;
 FOREACH kind IN ARRAY ARRAY['springtails','woodlice'] LOOP
  IF life ? kind OR (kind='springtails' AND b.springtails) OR (kind='woodlice' AND b.woodlouse_points>0) THEN
   life:=jsonb_set(life,ARRAY[kind],public.kq_bed_arthropod_step(life->kind,kind,w,coalesce(food,false),p_steps,p_dry));
   SELECT jsonb_agg(n ORDER BY i) INTO counts FROM (
    SELECT i,(SELECT count(*) FROM jsonb_array_elements(life->kind->'animals') a WHERE (a->>'layer')::int=i) n
    FROM generate_series(0,2) i
   ) layers;
   h.pockets:=jsonb_set(h.pockets,ARRAY[kind],counts);
  END IF;
 END LOOP;
 h.arthropod_life:=life;
 RETURN h;
END $$;

CREATE FUNCTION public.kq_bed_arthropod_active(life jsonb,kind text,legacy boolean)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE WHEN life->kind IS NULL THEN legacy ELSE EXISTS(
  SELECT FROM jsonb_array_elements(life->kind->'animals') a
  WHERE a->>'stage'='adult' AND a->>'activity'<>'refuge' AND (a->>'health')::int>=30) END
$$;

DO $apply$
DECLARE fn text; body text; a text; b text; patch jsonb;
BEGIN
 FOR fn,patch IN SELECT * FROM (VALUES
 ('public.kq_bed_habitat_project(public.kq_bed_habitat_history,public.kq_runs,int,timestamptz)',jsonb_build_array(
  jsonb_build_array('h.water_last:=round(water);h.air_last:=public.kq_bed_habitat_air(p_structure,water);', $s$
   h:=public.kq_bed_arthropods_advance(h,b,public.kq_game_elapsed_deadline(h.since,terminal*21600::numeric,cut),terminal-i+1,true);
   h.water_last:=round(water);h.air_last:=public.kq_bed_habitat_air(p_structure,water);$s$),
  jsonb_build_array('h.water_last:=round(water);h.air_last:=air_index;h.slot:=i;', $s$
   h:=public.kq_bed_arthropods_advance(h,b,sample_at,1,water<42);
   h.water_last:=round(water);h.air_last:=air_index;h.slot:=i;$s$),
  jsonb_build_array($s$WHEN (public.kq_bed_woodlouse_state(b,public.kq_bed_colony_day(sample_at))->>'status')='steady' THEN 5$s$,
   $s$WHEN public.kq_bed_arthropod_active(h.arthropod_life,'woodlice',
     (public.kq_bed_woodlouse_state(b,public.kq_bed_colony_day(sample_at))->>'status')='steady') THEN 5$s$))),
 ('public.kq_bed_rest_project(public.kq_bed_habitat_history,public.kq_living_beds,timestamptz)',jsonb_build_array(
  jsonb_build_array('h.worm_life IS NULL OR','(h.worm_life IS NULL AND h.arthropod_life IS NULL) OR'),
  jsonb_build_array('h.water_last:=0;h.air_last:=', $s$
   h:=public.kq_bed_arthropods_advance(h,b,public.kq_game_elapsed_deadline(anchor_at,(target-anchor_slot)*21600::numeric,cut),target-i+1,true);
   h.water_last:=0;h.air_last:=$s$),
  jsonb_build_array('h.water_last:=water;h.air_last:=air_index;h.rest_slot:=i;', $s$
   h:=public.kq_bed_arthropods_advance(h,b,sample_at,1,water<42);
   h.water_last:=water;h.air_last:=air_index;h.rest_slot:=i;$s$),
  jsonb_build_array($s$public.kq_bed_worm_has_adult(h.worm_life,'epigeic') AND h.worm_life ? 'epigeic' THEN 1$s$,
   $s$(public.kq_bed_worm_has_adult(h.worm_life,'epigeic') AND h.worm_life ? 'epigeic')
     OR public.kq_bed_arthropod_active(h.arthropod_life,'woodlice',false) THEN 1$s$))),
 ('public.kq_bed_habitat_checkpoint()',jsonb_build_array(
  jsonb_build_array('worm_life=h.worm_life,','worm_life=h.worm_life,arthropod_life=h.arthropod_life,'))),
 ('public.kq_bed_gallery_before_care()',jsonb_build_array(
  jsonb_build_array('worm_life=h.worm_life','worm_life=h.worm_life,arthropod_life=h.arthropod_life'))),
 ('public.kq_bed_rest_checkpoint(public.kq_living_beds,timestamptz)',jsonb_build_array(
  jsonb_build_array('AND worm_life IS NOT NULL','AND (worm_life IS NOT NULL OR arthropod_life IS NOT NULL)'),
  jsonb_build_array('worm_life=h.worm_life,','worm_life=h.worm_life,arthropod_life=h.arthropod_life,'))),
 ('public.kq_bed_habitat_summary(public.kq_living_beds,timestamptz)',jsonb_build_array(
  jsonb_build_array($s$'wormLife',h.worm_life,$s$,$s$'wormLife',h.worm_life,'arthropodLife',h.arthropod_life,$s$),
  jsonb_build_array('h.closed_at IS NOT NULL AND h.worm_life IS NOT NULL THEN h.rest_slot',
   'h.closed_at IS NOT NULL AND (h.worm_life IS NOT NULL OR h.arthropod_life IS NOT NULL) THEN h.rest_slot'),
  jsonb_build_array('h.closed_at IS NOT NULL AND h.worm_life IS NOT NULL THEN 30*b.area',
   'h.closed_at IS NOT NULL AND (h.worm_life IS NOT NULL OR h.arthropod_life IS NOT NULL) THEN 30*b.area'))),
 ('public.rpc_kq_medium(uuid,uuid,jsonb)',jsonb_build_array(
  jsonb_build_array('AND worm_life IS NOT NULL AND water_last','AND (worm_life IS NOT NULL OR arthropod_life IS NOT NULL) AND water_last'))),
 ('public.kq_bed_colony_benefits(public.kq_living_beds,timestamptz)',jsonb_build_array(
  jsonb_build_array($s$'fastCompost',c.state->>'fastCompost'='true' AND h.summary->>'pressure'='none'$s$,
   $s$'fastCompost',public.kq_bed_arthropod_active(h.summary->'arthropodLife','springtails',c.state->>'fastCompost'='true')
     AND h.summary->>'pressure'='none'$s$)))
 ) AS patches(target,changes)
 LOOP
  body:=pg_get_functiondef(fn::regprocedure);
  FOR a,b IN SELECT x->>0,x->>1 FROM jsonb_array_elements(patch) x LOOP
   IF length(body)-length(replace(body,a,''))<>length(a) THEN RAISE EXCEPTION 'kq_bed_arthropod_drift: % / %',fn,a; END IF;
   body:=replace(body,a,b);
  END LOOP;
  EXECUTE body;
 END LOOP;
END $apply$;
REVOKE ALL ON FUNCTION public.kq_bed_arthropod_step(jsonb,text,int[],boolean,int,boolean),
 public.kq_bed_arthropods_advance(public.kq_bed_habitat_history,public.kq_living_beds,timestamptz,int,boolean),
 public.kq_bed_arthropod_active(jsonb,text,boolean)
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
