BEGIN;
SET LOCAL lock_timeout='5s';

-- A deliberately emptied family is known and eligible for genuine reseeding,
-- independently of its past deaths. Legacy unsampled families still are not.
CREATE OR REPLACE FUNCTION public.kq_bed_worm_extinct(life jsonb,guild text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT coalesce(jsonb_array_length(life->guild->'animals')=0
  AND ((life->guild->>'deaths')::int>0 OR life->guild->'relocatedEmpty'='true'::jsonb),false)
$$;

DO $apply$
DECLARE fn regprocedure; body text; a text; b text; patch jsonb;
BEGIN
 FOR fn,patch IN SELECT * FROM (VALUES
 ('public.kq_living_bed_snapshot_before_pbi_withdrawal(uuid)'::regprocedure,jsonb_build_array(
  jsonb_build_array($s$|| jsonb_build_object('individualFaunaRelocation',true)$s$,
                    $s$|| jsonb_build_object('individualFaunaRelocation',true,'canVacateFauna',true)$s$))),
 ('public.kq_medium_before_pbi_withdrawal(uuid,uuid,jsonb)'::regprocedure,jsonb_build_array(
  jsonb_build_array('worm boolean:=family IN', 'vacated boolean; worm boolean:=family IN'),
  jsonb_build_array($s$ IF NOT EXISTS(SELECT FROM jsonb_array_elements(prior->'animals') a
       WHERE a->'id' IS DISTINCT FROM to_jsonb(individual) AND coalesce((a->>'health')::int,0)>0)
  THEN RAISE EXCEPTION 'kq_bed_relocate_last'; END IF;$s$,
                    $s$ -- Unhealthy entries are allowed to age naturally while a survivor remains.
 -- On vacancy retain family history, not expired placeholders.
 vacated:=NOT EXISTS(SELECT FROM jsonb_array_elements(prior->'animals') a
       WHERE a->'id' IS DISTINCT FROM to_jsonb(individual) AND coalesce((a->>'health')::int,0)>0);$s$),
  jsonb_build_array($s$ prior:=jsonb_set(prior,'{animals}',keep);$s$,$s$ IF vacated THEN
  keep:='[]'::jsonb;
  prior:=prior||jsonb_build_object('relocatedEmpty',true);
 END IF;
 prior:=jsonb_set(prior,'{animals}',keep);$s$),
  jsonb_build_array('worm_points=greatest(1,worm_points-1)','worm_points=CASE WHEN vacated THEN 0 ELSE greatest(1,worm_points-1) END'),
  jsonb_build_array('spring_points=greatest(1,spring_points-1)','spring_points=CASE WHEN vacated THEN 0 ELSE greatest(1,spring_points-1) END'),
  jsonb_build_array('woodlouse_points=greatest(1,woodlouse_points-1)','woodlouse_points=CASE WHEN vacated THEN 0 ELSE greatest(1,woodlouse_points-1) END'))),
 ('public.kq_worm_life_step(jsonb,text,int,boolean,int,boolean)'::regprocedure,jsonb_build_array(
   jsonb_build_array($s$ lifespan:=CASE guild$s$,$s$ IF previous->'relocatedEmpty'='true'::jsonb AND previous->'animals'='[]'::jsonb THEN
  RETURN previous;
 END IF;
 lifespan:=CASE guild$s$))),
 ('public.kq_bed_arthropod_step(jsonb,text,int[],boolean,int,boolean)'::regprocedure,jsonb_build_array(
   jsonb_build_array($s$ maturity:=CASE WHEN is_spring$s$,$s$ IF previous->'relocatedEmpty'='true'::jsonb AND previous->'animals'='[]'::jsonb THEN
  RETURN previous;
 END IF;
 maturity:=CASE WHEN is_spring$s$))),
 ('public.kq_bed_population_state(public.kq_living_beds,timestamptz,jsonb)'::regprocedure,jsonb_build_array(
   jsonb_build_array($s$    -- A zero census never justifies a removal. Only a documented death
    -- unlocks reseeding, the same condition used by both purchase paths.
    status:=CASE WHEN (cohort->>'deaths')::int>0 THEN 'extinct' ELSE 'unknown' END;$s$,$s$    status:=CASE WHEN cohort->'relocatedEmpty'='true'::jsonb THEN 'vacated'
                WHEN (cohort->>'deaths')::int>0 THEN 'extinct' ELSE 'unknown' END;$s$))),
 ('public.kq_bed_colony_benefits(public.kq_living_beds,timestamptz)'::regprocedure,jsonb_build_array(
  jsonb_build_array($s$'canIntroduce',live.organic AND NOT b.care_due AND b.woodlouse_points=0,$s$,
                    $s$'canIntroduce',live.organic AND NOT b.care_due AND b.woodlouse_points=0
     AND c.state#>>'{observation,woodlice}' IS DISTINCT FROM 'vacated',$s$))),
 ('public.kq_bed_restart_worm_family(jsonb,text)'::regprocedure,jsonb_build_array(
  jsonb_build_array($s$ SELECT previous||jsonb_build_object('serial',$s$,$s$ SELECT (previous-'relocatedEmpty')||jsonb_build_object('serial',$s$))),
 ('public.kq_medium_before_mycorrhiza(uuid,uuid,jsonb)'::regprocedure,jsonb_build_array(
  jsonb_build_array('reseed boolean:=', 'vacated boolean:=false; reseed boolean:='),
  jsonb_build_array($s$ IF reseed THEN previous:=previous||jsonb_build_object('cooldown',seed->'cooldown'); END IF;$s$,$s$ IF reseed THEN
  vacated:=coalesce(previous->'relocatedEmpty'='true'::jsonb,false);
  previous:=(previous-'relocatedEmpty')||jsonb_build_object('cooldown',seed->'cooldown');
 END IF;$s$),
  jsonb_build_array($s$ UPDATE public.kq_living_beds SET revision=revision+1 WHERE user_id=p_user_id AND zone_id=z;$s$,$s$ UPDATE public.kq_living_beds SET revision=revision+1,
  worm_points=CASE WHEN vacated AND family='epigeic' THEN 3 ELSE worm_points END,
  spring_points=CASE WHEN vacated AND family='springtails' THEN 3 ELSE spring_points END,
  woodlouse_points=CASE WHEN vacated AND family='woodlice' THEN 3 ELSE woodlouse_points END
 WHERE user_id=p_user_id AND zone_id=z;$s$))),
 ('public.kq_medium_before_companions(uuid,uuid,jsonb)'::regprocedure,jsonb_build_array(
  jsonb_build_array($s$  previous||jsonb_build_object('animals',cohort,$s$,$s$  (previous-'relocatedEmpty')||jsonb_build_object('animals',cohort,$s$),
  jsonb_build_array($s$ UPDATE public.kq_living_beds SET revision=revision+1 WHERE user_id=p_user_id AND zone_id=z;$s$,$s$ UPDATE public.kq_living_beds SET revision=revision+1,
  spring_points=CASE WHEN kind='springtails' AND previous->'relocatedEmpty'='true'::jsonb THEN 3 ELSE spring_points END,
  woodlouse_points=CASE WHEN kind='woodlice' AND previous->'relocatedEmpty'='true'::jsonb THEN 3 ELSE woodlouse_points END
 WHERE user_id=p_user_id AND zone_id=z;$s$))),
 ('public.kq_medium_before_bed_blends(uuid,uuid,jsonb)'::regprocedure,jsonb_build_array(
  jsonb_build_array($s$  IF reseed IS NOT NULL THEN
   UPDATE public.kq_bed_habitat_history h SET$s$,$s$  IF reseed IS NOT NULL THEN
   IF reseed='epigeic' AND EXISTS(SELECT FROM public.kq_bed_habitat_history h
    WHERE h.user_id=p_user_id AND h.zone_id=zid AND h.worm_life#>'{epigeic,relocatedEmpty}'='true'::jsonb) THEN
    UPDATE public.kq_living_beds SET worm_points=3 WHERE user_id=p_user_id AND zone_id=zid;
   END IF;
   UPDATE public.kq_bed_habitat_history h SET$s$)))
 ) AS patches(target,changes)
 LOOP
  body:=pg_get_functiondef(fn);
  FOR a,b IN SELECT x->>0,x->>1 FROM jsonb_array_elements(patch) x LOOP
   IF position(b IN body)>0 THEN CONTINUE; END IF;
   IF length(body)-length(replace(body,a,''))<>length(a) THEN RAISE EXCEPTION 'kq_bed_fauna_vacancy_drift: % / %',fn,a; END IF;
   body:=replace(body,a,b);
  END LOOP;
  EXECUTE body;
 END LOOP;
END $apply$;
NOTIFY pgrst,'reload schema';
COMMIT;
