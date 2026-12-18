BEGIN;
SET LOCAL lock_timeout='5s';

CREATE FUNCTION public.kq_bed_reinforcement_prices() RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT '{"epigeic":750,"endogeic":750,"anecic":750,"springtails":450,"woodlice":500}'::jsonb
$$;

CREATE FUNCTION public.kq_bed_reinforcement_caps() RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT '{"epigeic":6,"endogeic":6,"anecic":6,"springtails":6,"woodlice":5}'::jsonb
$$;

ALTER FUNCTION public.kq_living_bed_snapshot(uuid) RENAME TO kq_living_bed_snapshot_before_reinforce;
CREATE FUNCTION public.kq_living_bed_snapshot(p_user uuid) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT public.kq_living_bed_snapshot_before_reinforce(p_user)||
  jsonb_build_object('faunaReinforcementCentsPerM2',public.kq_bed_reinforcement_prices(),
   'faunaReinforcementCaps',public.kq_bed_reinforcement_caps())
$$;

ALTER FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) RENAME TO kq_medium_before_reinforce;
CREATE FUNCTION public.rpc_kq_medium(p_user_id uuid,p_request_key uuid,p_command jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 z text:=p_command->>'zoneId'; family text:=p_command->>'kind'; original jsonb; at_time timestamptz;
 site_input jsonb:=p_command->'placement'; site public.kq_bed_fauna_placements%rowtype;
 r public.kq_runs%rowtype; b public.kq_living_beds%rowtype; h public.kq_bed_habitat_history%rowtype;
 cash bigint; cents int; unit_price int:=(public.kq_bed_reinforcement_prices()->>family)::int;
 worm boolean:=family IN ('epigeic','endogeic','anecic'); cap int:=(public.kq_bed_reinforcement_caps()->>family)::int;
 previous jsonb; seed jsonb; incoming jsonb; n int; capacity_left int; counts jsonb;
BEGIN
 IF p_command->>'action' IS DISTINCT FROM 'bed-fauna-reinforce' THEN
  RETURN public.kq_medium_before_reinforce(p_user_id,p_request_key,p_command);
 END IF;
 IF p_user_id IS NULL OR p_request_key IS NULL OR z IS NULL OR length(z) NOT BETWEEN 1 AND 80 OR unit_price IS NULL
 THEN RAISE EXCEPTION 'kq_medium_invalid'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 SELECT command INTO original FROM public.kq_medium_receipts WHERE user_id=p_user_id AND request_key=p_request_key;
 IF FOUND THEN
  IF original IS DISTINCT FROM p_command THEN RAISE EXCEPTION 'kq_medium_replay'; END IF;
  RETURN public.kq_medium_before_reinforce(p_user_id,NULL,NULL);
 END IF;
 IF jsonb_typeof(site_input) IS DISTINCT FROM 'object'
  OR jsonb_typeof(site_input->'x') IS DISTINCT FROM 'number'
  OR jsonb_typeof(site_input->'layer') IS DISTINCT FROM 'number'
  OR (site_input->>'x') !~ '^[0-9]{2,3}$' OR (site_input->>'x')::int NOT BETWEEN 60 AND 940
  OR (site_input->>'layer') !~ '^[0-2]$'
  OR (site_input ? 'y' AND (jsonb_typeof(site_input->'y') IS DISTINCT FROM 'number'
   OR (site_input->>'y') !~ '^[0-9]{1,3}$' OR ((site_input->>'y')::int*3)/1000 IS DISTINCT FROM (site_input->>'layer')::int))
 THEN RAISE EXCEPTION 'kq_bed_fauna_placement_invalid'; END IF;
 SELECT cash_cents INTO cash FROM public.kq_equipment_wallets WHERE user_id=p_user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'kq_medium_profile'; END IF;
 -- Same wallet / workday / active run / physical bed ordering as other culture actions.
 PERFORM 1 FROM public.kq_staff_accounts WHERE user_id=p_user_id FOR UPDATE;
 SELECT rr.* INTO r FROM public.kq_runs rr
 JOIN public.kq_living_beds live ON live.active_run=rr.id AND live.user_id=rr.user_id AND live.zone_id=rr.warehouse_zone_id
 WHERE live.user_id=p_user_id AND live.zone_id=z AND rr.status='active' AND rr.campaign_id IS NULL
  AND coalesce((rr.state->>'stageIndex')::int,0)<5
  AND NOT coalesce((rr.state->>'cultureDead')::boolean,false)
  AND NOT coalesce(rr.state->>'phase'='complete',false) FOR UPDATE OF rr;
 SELECT * INTO b FROM public.kq_living_beds WHERE user_id=p_user_id AND zone_id=z FOR UPDATE;
 IF NOT FOUND OR b.active_run IS DISTINCT FROM r.id OR r.id IS NULL OR b.care_due OR
  p_command->'expectedRevision' IS DISTINCT FROM to_jsonb(b.revision)
 THEN RAISE EXCEPTION 'kq_bed_plan_changed'; END IF;
 IF NOT EXISTS(SELECT FROM public.kq_warehouse_layouts w WHERE w.user_id=p_user_id AND public.kq_living_bed_installed(w.state,z,b.area))
 THEN RAISE EXCEPTION 'kq_bed_unavailable'; END IF;
 at_time:=clock_timestamp();
 IF NOT worm AND (NOT public.kq_bed_mulch_covered(b,at_time)
  OR (family='woodlice' AND public.kq_bed_woodlouse_capacity(b)<3))
 THEN RAISE EXCEPTION 'kq_bed_reinforce_habitat'; END IF;
 cents:=unit_price*b.area;
 IF p_command->'expectedCents' IS DISTINCT FROM to_jsonb(cents) THEN RAISE EXCEPTION 'kq_medium_price'; END IF;
 IF cash<cents THEN RAISE EXCEPTION 'kq_medium_cash'; END IF;
 SELECT * INTO h FROM public.kq_bed_habitat_history WHERE user_id=p_user_id AND zone_id=z AND run_id=r.id AND closed_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'kq_bed_reinforce_population'; END IF;
 h:=public.kq_bed_habitat_project(h,r,coalesce((b.mix#>>'{profile,air}')::int,50),at_time);
 previous:=CASE WHEN worm THEN h.worm_life ELSE h.arthropod_life END->family;
 IF jsonb_typeof(previous->'animals') IS DISTINCT FROM 'array'
  OR jsonb_array_length(previous->'animals')=0
 THEN RAISE EXCEPTION 'kq_bed_reinforce_population'; END IF;
 capacity_left:=cap-jsonb_array_length(previous->'animals');
 IF capacity_left<=0 THEN RAISE EXCEPTION 'kq_bed_reinforce_capacity'; END IF;
 n:=(previous->>'serial')::int;
 site.x:=(site_input->>'x')::int; site.y:=(site_input->>'y')::int;
 site.layer:=(site_input->>'layer')::int; site.introduced_at:=at_time;
 seed:=CASE WHEN worm THEN public.kq_worm_life_step(NULL,family,0,false,0,false)
       ELSE public.kq_bed_arthropod_step(NULL,family,ARRAY[0,0,0],false,0,true) END;
 seed:=public.kq_bed_release_cohort(seed,site);
 SELECT jsonb_agg(a||jsonb_build_object('id',n+i,
    'release',a->'release'||'{"reinforcement":true}'::jsonb) ORDER BY i)
 INTO incoming FROM jsonb_array_elements(seed->'animals') WITH ORDINALITY t(a,i) WHERE i=1;
 previous:=previous||jsonb_build_object('animals',(previous->'animals')||incoming,'serial',n+1);
 IF worm THEN
  h.worm_life:=jsonb_set(h.worm_life,ARRAY[family],previous);
  h.pockets:=public.kq_bed_worm_life_layers(h.pockets,h.worm_life);
 ELSE
  h.arthropod_life:=jsonb_set(h.arthropod_life,ARRAY[family],previous);
  SELECT jsonb_agg(amount ORDER BY i) INTO counts FROM (
   SELECT i,(SELECT count(*) FROM jsonb_array_elements(previous->'animals') a WHERE (a->>'layer')::int=i) amount
   FROM generate_series(0,2) i
  ) grouped;
  h.pockets:=jsonb_set(h.pockets,ARRAY[family],counts);
 END IF;
 PERFORM public.kq_treasury_initialize(p_user_id);
 UPDATE public.kq_equipment_wallets SET cash_cents=cash_cents-cents,updated_at=at_time WHERE user_id=p_user_id;
 PERFORM public.kq_treasury_pair(p_user_id,'culture-input','warehouse-bed:'||p_request_key::text,
    at_time,'expense_other','suspense',cents,'Renfort du bac vivant');
 -- Persist the projected elapsed history and the additions together.
 UPDATE public.kq_bed_habitat_history SET slot=h.slot,dry=h.dry,air=h.air,balanced=h.balanced,pressure=h.pressure,
   water_last=h.water_last,air_last=h.air_last,flower_fit=h.flower_fit,flower_active=h.flower_active,
   gallery_segments=h.gallery_segments,gallery_top=h.gallery_top,gallery_mid=h.gallery_mid,gallery_deep=h.gallery_deep,
   pockets=h.pockets,worm_life=h.worm_life,arthropod_life=h.arthropod_life,mycelium=h.mycelium,
   mulch_work_since=h.mulch_work_since,mulch_work_code=h.mulch_work_code,mulch_work=h.mulch_work
 WHERE user_id=p_user_id AND zone_id=z AND run_id=r.id;
 UPDATE public.kq_living_beds SET revision=revision+1 WHERE user_id=p_user_id AND zone_id=z;
 INSERT INTO public.kq_medium_receipts VALUES(p_user_id,p_request_key,p_command);
 RETURN public.kq_medium_before_reinforce(p_user_id,NULL,NULL);
END $$;

DO $apply$
DECLARE fn regprocedure; body text; a text; b text; patch jsonb;
BEGIN
 FOR fn,patch IN SELECT * FROM (VALUES
 ('public.kq_bed_log_receipt()'::regprocedure,jsonb_build_array(
  jsonb_build_array($s$  WHEN 'bed-arthropod-reseed' THEN$s$,$p$  WHEN 'bed-fauna-reinforce' THEN k:='introduce'; detail:=NEW.command->>'kind';
  WHEN 'bed-arthropod-reseed' THEN$p$))),
 ('public.kq_bed_sync_gallery(public.kq_bed_habitat_history,boolean)'::regprocedure,jsonb_build_array(
  jsonb_build_array('previous_segment jsonb;','previous_segment jsonb; recruit jsonb;'),
  jsonb_build_array($s$     SELECT * INTO release_point FROM public.kq_bed_fauna_placements p$s$,$p$
     -- Use a new segment only, for an eligible recruit that has not yet
     -- cut a stretch. Never teleport a resident or rewrite an old path.
     SELECT a INTO recruit FROM jsonb_array_elements(h.worm_life->guild->'animals') a
     WHERE a#>>'{release,reinforcement}'='true' AND a->>'stage'='adult' AND (a->>'health')::int>=30
      AND (a->>'layer')::int=level AND NOT EXISTS (
       SELECT FROM jsonb_array_elements(coalesce(h.gallery_segments,'[]')||segments) s
       WHERE s->>'guild'=guild AND s->>'actorId'=a->>'id')
     ORDER BY (a->>'id')::int LIMIT 1;
     IF FOUND THEN
      release_point.x:=(recruit#>>'{release,x}')::int;
      release_point.y:=(recruit#>>'{release,y}')::int;
      release_point.layer:=(recruit#>>'{release,layer}')::int;
      release_point.introduced_at:=(recruit#>>'{release,introducedAt}')::timestamptz;
      actor:=(recruit->>'id')::int;
     ELSE
     SELECT * INTO release_point FROM public.kq_bed_fauna_placements p$p$),
  jsonb_build_array($s$     IF FOUND THEN
      SELECT s INTO previous_segment FROM jsonb_array_elements(segments) WITH ORDINALITY t(s,i)
      WHERE s->>'guild'=guild AND s->>'releaseAt'=(to_jsonb(release_point.introduced_at)#>>'{}')$s$,$p$
     END IF;
     IF release_point.x IS NOT NULL THEN
      SELECT s INTO previous_segment FROM jsonb_array_elements(segments) WITH ORDINALITY t(s,i)
      WHERE s->>'guild'=guild AND s->>'releaseAt'=(to_jsonb(release_point.introduced_at)#>>'{}')
       AND (recruit IS NULL OR s->>'actorId'=recruit->>'id')$p$)))
 ) AS patches(target,changes)
 LOOP
  body:=pg_get_functiondef(fn);
  FOR a,b IN SELECT x->>0,x->>1 FROM jsonb_array_elements(patch) x LOOP
   IF length(body)-length(replace(body,a,''))<>length(a) THEN RAISE EXCEPTION 'kq_bed_reinforce_drift: % / %',fn,a; END IF;
   body:=replace(body,a,b);
  END LOOP;
  EXECUTE body;
 END LOOP;
END $apply$;
REVOKE ALL ON FUNCTION public.kq_bed_reinforcement_prices(),public.kq_bed_reinforcement_caps(),public.kq_living_bed_snapshot_before_reinforce(uuid),
 public.kq_living_bed_snapshot(uuid),public.kq_medium_before_reinforce(uuid,uuid,jsonb),
 public.rpc_kq_medium(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
