BEGIN;
SET LOCAL lock_timeout='5s';

-- No backfill. The confirmed site belongs to the introduced individuals,
-- not to every future descendant of that family. All coordinates are
-- copied from the server-validated row, never from untrusted client JSON.
CREATE FUNCTION public.kq_bed_release_cohort(cohort jsonb, site public.kq_bed_fauna_placements)
RETURNS jsonb LANGUAGE sql STABLE STRICT SET search_path='' AS $$
 SELECT jsonb_set(cohort,'{animals}',
  (SELECT coalesce(jsonb_agg(a||jsonb_build_object('layer',site.layer,'release',
     jsonb_strip_nulls(jsonb_build_object('x',site.x,'y',site.y,'layer',site.layer,'introducedAt',site.introduced_at))
    ) ORDER BY i),'[]'::jsonb)
   FROM jsonb_array_elements(cohort->'animals') WITH ORDINALITY t(a,i)))
$$;
REVOKE ALL ON FUNCTION public.kq_bed_release_cohort(jsonb,public.kq_bed_fauna_placements)
 FROM PUBLIC,anon,authenticated,service_role;

-- The existing BEFORE UPDATE checkpoint projects OLD through the action
-- boundary. Reject drift rather than crediting work before introduction.
DO $apply$
DECLARE fn text; body text; a text; b text; patch jsonb;
BEGIN
 body:=pg_get_functiondef('public.kq_bed_gallery_before_care()'::regprocedure);
 IF position('OLD.woodlouse_points,OLD.spring_points,OLD.springtails' in body)=0
 OR position('NEW.woodlouse_points,NEW.spring_points,NEW.springtails' in body)=0
 OR position('arthropod_life=h.arthropod_life' in body)=0
 THEN RAISE EXCEPTION 'kq_bed_release_checkpoint_drift'; END IF;
 FOR fn,patch IN SELECT * FROM (VALUES
 ('public.kq_living_bed_snapshot(uuid)',jsonb_build_array(
  jsonb_build_array(' RETURN base;', $s$ RETURN base||jsonb_build_object('activeFaunaPlacement',true);$s$))),
 ('public.kq_medium_before_bed_blends(uuid,uuid,jsonb)',jsonb_build_array(
  jsonb_build_array($s$NOT z.running OR act='bed-worms'$s$,$s$NOT z.running OR act IN ('bed-worms','bed-fauna')$s$),
  jsonb_build_array($s$b.active_run IS NOT NULL AND act<>'bed-worms'$s$,$s$b.active_run IS NOT NULL AND act NOT IN ('bed-worms','bed-fauna')$s$))),
 ('public.kq_bed_colony_benefits(public.kq_living_beds,timestamptz)',jsonb_build_array(
  jsonb_build_array('live.organic AND b.active_run IS NULL AND NOT b.care_due AND b.woodlouse_points=0',
    'live.organic AND NOT b.care_due AND b.woodlouse_points=0'))),
 ('public.kq_worm_life_step(jsonb,text,int,boolean,int,boolean)',jsonb_build_array(
  jsonb_build_array($s$jsonb_build_array(jsonb_build_object(
   'id',id,'age',age$s$,$s$jsonb_build_array((CASE WHEN animal ? 'release' THEN jsonb_build_object('release',animal->'release') ELSE '{}'::jsonb END)||jsonb_build_object(
   'id',id,'age',age$s$))),
 ('public.kq_bed_arthropod_step(jsonb,text,int[],boolean,int,boolean)',jsonb_build_array(
  jsonb_build_array($s$jsonb_build_array(jsonb_build_object('id',id,'age',age$s$,$s$jsonb_build_array((CASE WHEN current_animal ? 'release' THEN jsonb_build_object('release',current_animal->'release') ELSE '{}'::jsonb END)||jsonb_build_object('id',id,'age',age$s$))),
 ('public.kq_bed_worm_life_sample(public.kq_bed_habitat_history,public.kq_living_beds,int,boolean,int,int,boolean,timestamptz)',jsonb_build_array(
  jsonb_build_array('release_layer int;', 'origin public.kq_bed_fauna_placements%rowtype;'),
  jsonb_build_array('SELECT p.layer INTO release_layer','SELECT p.* INTO origin'),
  jsonb_build_array('public.kq_bed_fauna_start_layer(state,release_layer)','public.kq_bed_release_cohort(state,origin)'))),
 ('public.kq_bed_arthropods_advance(public.kq_bed_habitat_history,public.kq_living_beds,timestamptz,int,boolean)',jsonb_build_array(
  jsonb_build_array('release_layer int;', 'origin public.kq_bed_fauna_placements%rowtype;'),
  jsonb_build_array('SELECT p.layer INTO release_layer','SELECT p.* INTO origin'),
  jsonb_build_array('public.kq_bed_fauna_start_layer(next_cohort,release_layer)','public.kq_bed_release_cohort(next_cohort,origin)'))),
 ('public.kq_bed_record_fauna_placement()',jsonb_build_array(
  jsonb_build_array('DECLARE placement_kind text;', 'DECLARE origin public.kq_bed_fauna_placements%rowtype; placement_kind text; current_run uuid; seed jsonb;'),
  jsonb_build_array('introduced_at=EXCLUDED.introduced_at;', $s$introduced_at=EXCLUDED.introduced_at RETURNING * INTO origin;
 -- At this point the bed trigger has checkpointed the OLD habitat. Only
 -- initialise an absent group, never replace occupants, and do not invent
 -- a water sample, a segment or an extra tick. Before sowing, keep the
 -- established first-sample path; closed families retain reseed rules.
 SELECT b.active_run INTO current_run FROM public.kq_living_beds b
 WHERE b.user_id=NEW.user_id AND b.zone_id=z;
 IF current_run IS NOT NULL AND NEW.command->>'action' IN ('bed-fauna','bed-woodlice','bed-worms') THEN
  IF placement_kind IN ('springtails','woodlice') THEN
   -- Zero ticks: hydrology is not consumed. Until the first reading these
   -- adults are resting, not earning activity or processing litter.
   seed:=public.kq_bed_release_cohort(public.kq_bed_arthropod_step(NULL,placement_kind,ARRAY[0,0,0],false,0,true),origin);
   UPDATE public.kq_bed_habitat_history h SET
    arthropod_life=jsonb_set(coalesce(h.arthropod_life,'{}'),ARRAY[placement_kind],seed),
    pockets=jsonb_set(h.pockets,ARRAY[placement_kind],(
     SELECT jsonb_agg(CASE WHEN i=start_layer THEN jsonb_array_length(seed->'animals') ELSE 0 END ORDER BY i)
     FROM generate_series(0,2) i))
   WHERE h.user_id=NEW.user_id AND h.zone_id=z AND h.run_id=current_run
    AND h.closed_at IS NULL AND h.arthropod_life->placement_kind IS NULL;
  ELSIF NEW.command ? 'guild' THEN
   seed:=public.kq_bed_release_cohort(public.kq_worm_life_step(NULL,placement_kind,0,false,0,false),origin);
   UPDATE public.kq_bed_habitat_history h SET
    worm_life=jsonb_set(coalesce(h.worm_life,'{}'),ARRAY[placement_kind],seed),
    pockets=public.kq_bed_worm_life_layers(h.pockets,jsonb_set(coalesce(h.worm_life,'{}'),ARRAY[placement_kind],seed))
   WHERE h.user_id=NEW.user_id AND h.zone_id=z AND h.run_id=current_run
    AND h.closed_at IS NULL AND h.worm_life->placement_kind IS NULL;
  END IF;
  RETURN NEW;
 END IF;$s$),
  jsonb_build_array('public.kq_bed_fauna_start_layer(h.arthropod_life->placement_kind,start_layer)','public.kq_bed_release_cohort(h.arthropod_life->placement_kind,origin)'),
  jsonb_build_array('worm_life=jsonb_set(h.worm_life,ARRAY[placement_kind],public.kq_bed_fauna_start_layer(h.worm_life->placement_kind,start_layer))',
   'worm_life=jsonb_set(h.worm_life,ARRAY[placement_kind],public.kq_bed_release_cohort(h.worm_life->placement_kind,origin))'),
  jsonb_build_array('public.kq_bed_fauna_start_layer(h.worm_life->placement_kind,start_layer)','public.kq_bed_release_cohort(h.worm_life->placement_kind,origin)')))
 ) AS patches(target,changes)
 LOOP
  body:=replace(pg_get_functiondef(fn::regprocedure),E'\r\n',E'\n');
  FOR a,b IN SELECT x->>0,x->>1 FROM jsonb_array_elements(patch) x LOOP
   IF length(body)-length(replace(body,a,''))<>length(a) THEN RAISE EXCEPTION 'kq_bed_release_drift: % / %',fn,a; END IF;
   body:=replace(body,a,b);
  END LOOP;
  EXECUTE body;
 END LOOP;
END $apply$;
COMMIT;
