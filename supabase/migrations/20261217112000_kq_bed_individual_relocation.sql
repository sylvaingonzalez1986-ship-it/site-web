BEGIN;
SET LOCAL lock_timeout='5s';

-- The previous action remains a distinct capacity-index correction. This one
-- removes exactly one tracked resident and keeps the source record in receipts.
DO $guard$
BEGIN
 IF to_regprocedure('public.kq_medium_before_individual_relocation(uuid,uuid,jsonb)') IS NULL THEN
  ALTER FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) RENAME TO kq_medium_before_individual_relocation;
  ALTER FUNCTION public.kq_living_bed_snapshot(uuid) RENAME TO kq_living_bed_snapshot_before_individual_relocation;
 END IF;
END $guard$;

CREATE OR REPLACE FUNCTION public.kq_living_bed_snapshot(p_user uuid) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT public.kq_living_bed_snapshot_before_individual_relocation(p_user)
  || jsonb_build_object('individualFaunaRelocation',true)
$$;

CREATE OR REPLACE FUNCTION public.rpc_kq_medium(p_user_id uuid,p_request_key uuid,p_command jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 z text:=p_command->>'zoneId'; family text:=p_command->>'kind'; id_text text:=p_command->>'individualId';
 worm boolean:=family IN ('epigeic','endogeic','anecic');
 at_time timestamptz; original jsonb; individual int; prior jsonb; keep jsonb; layers jsonb;
 b public.kq_living_beds; r public.kq_runs; h public.kq_bed_habitat_history;
BEGIN
 IF p_command->>'action' IS DISTINCT FROM 'bed-fauna-relocate-one' THEN
  RETURN public.kq_medium_before_individual_relocation(p_user_id,p_request_key,p_command);
 END IF;
 IF p_user_id IS NULL OR p_request_key IS NULL OR z IS NULL OR length(z) NOT BETWEEN 1 AND 80
  OR jsonb_typeof(p_command->'zoneId') IS DISTINCT FROM 'string'
  OR family IS NULL OR family NOT IN ('epigeic','endogeic','anecic','springtails','woodlice')
  OR jsonb_typeof(p_command->'kind') IS DISTINCT FROM 'string'
  OR jsonb_typeof(p_command->'individualId') IS DISTINCT FROM 'number'
  OR id_text !~ '^[1-9][0-9]{0,9}$'
  OR p_command-ARRAY['action','zoneId','expectedRevision','kind','individualId']<>'{}'::jsonb
  THEN RAISE EXCEPTION 'kq_medium_invalid'; END IF;
 IF id_text::bigint>2147483647 THEN RAISE EXCEPTION 'kq_medium_invalid'; END IF;
 individual:=id_text::int;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 SELECT command INTO original FROM public.kq_medium_receipts WHERE user_id=p_user_id AND request_key=p_request_key;
 IF FOUND THEN
  IF original IS DISTINCT FROM p_command THEN RAISE EXCEPTION 'kq_medium_replay'; END IF;
  RETURN public.kq_medium_before_individual_relocation(p_user_id,NULL,NULL);
 END IF;
 -- Same lock order as placement, reinstatement, and other bed actions.
 PERFORM 1 FROM public.kq_equipment_wallets WHERE user_id=p_user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'kq_medium_profile'; END IF;
 PERFORM 1 FROM public.kq_staff_accounts WHERE user_id=p_user_id FOR UPDATE;
 SELECT rr.* INTO r FROM public.kq_runs rr
 JOIN public.kq_living_beds bb ON bb.active_run=rr.id AND bb.user_id=rr.user_id AND bb.zone_id=rr.warehouse_zone_id
 WHERE bb.user_id=p_user_id AND bb.zone_id=z AND rr.campaign_id IS NULL AND rr.status='active'
 AND coalesce((rr.state->>'stageIndex')::int,0)<5
 AND rr.state->>'cultureDead' IS DISTINCT FROM 'true' AND rr.state->>'phase' IS DISTINCT FROM 'complete'
 FOR UPDATE OF rr;
 SELECT * INTO b FROM public.kq_living_beds WHERE user_id=p_user_id AND zone_id=z FOR UPDATE;
 IF NOT FOUND OR NOT EXISTS(SELECT FROM public.kq_warehouse_layouts w
  WHERE w.user_id=p_user_id AND public.kq_living_bed_installed(w.state,z,b.area))
  THEN RAISE EXCEPTION 'kq_bed_unavailable'; END IF;
 at_time:=clock_timestamp();
 IF p_command->'expectedRevision' IS DISTINCT FROM to_jsonb(b.revision) OR b.care_due OR
  (b.active_run IS NOT NULL AND (r.id IS DISTINCT FROM b.active_run OR r.warehouse_water_at>at_time))
  THEN RAISE EXCEPTION 'kq_bed_plan_changed'; END IF;
 SELECT * INTO h FROM public.kq_bed_habitat_history WHERE user_id=p_user_id AND zone_id=z FOR UPDATE;
 IF NOT FOUND OR (b.active_run IS NULL AND (h.closed_at IS NULL OR h.closed_at>at_time))
  OR (b.active_run IS NOT NULL AND (h.run_id IS DISTINCT FROM r.id OR h.closed_at IS NOT NULL OR h.since>at_time))
  THEN RAISE EXCEPTION 'kq_bed_relocate_individual'; END IF;
 h:=CASE WHEN b.active_run IS NULL THEN public.kq_bed_rest_project(h,b,at_time)
  ELSE public.kq_bed_habitat_project(h,r,coalesce((b.mix#>>'{profile,air}')::int,50),at_time) END;
 prior:=(CASE WHEN worm THEN h.worm_life ELSE h.arthropod_life END)->family;
 IF jsonb_typeof(prior->'animals') IS DISTINCT FROM 'array'
  THEN RAISE EXCEPTION 'kq_bed_relocate_individual'; END IF;
 IF (SELECT count(*) FROM jsonb_array_elements(prior->'animals') a
       WHERE a->'id'=to_jsonb(individual))<>1
  OR NOT EXISTS(SELECT FROM jsonb_array_elements(prior->'animals') a
       WHERE a->'id'=to_jsonb(individual) AND coalesce((a->>'health')::int,0)>0)
  THEN RAISE EXCEPTION 'kq_bed_relocate_individual'; END IF;
 IF NOT EXISTS(SELECT FROM jsonb_array_elements(prior->'animals') a
       WHERE a->'id' IS DISTINCT FROM to_jsonb(individual) AND coalesce((a->>'health')::int,0)>0)
  THEN RAISE EXCEPTION 'kq_bed_relocate_last'; END IF;
 SELECT jsonb_agg(a ORDER BY i) INTO keep
  FROM jsonb_array_elements(prior->'animals') WITH ORDINALITY t(a,i)
  WHERE a->'id' IS DISTINCT FROM to_jsonb(individual);
 -- Keep the family serial, births and deaths. Survivors retain position,
 -- ages and release anchors. Only the ecological cursor advances normally.
 prior:=jsonb_set(prior,'{animals}',keep);
 IF worm THEN
  h.worm_life:=jsonb_set(h.worm_life,ARRAY[family],prior);
  h.pockets:=public.kq_bed_worm_life_layers(h.pockets,h.worm_life);
 ELSE
  h.arthropod_life:=jsonb_set(h.arthropod_life,ARRAY[family],prior);
  SELECT jsonb_agg(n ORDER BY i) INTO layers FROM (
   SELECT i,(SELECT count(*) FROM jsonb_array_elements(keep) a WHERE (a->>'layer')::int=i) n
    FROM generate_series(0,2) i
  ) grouped;
  h.pockets:=jsonb_set(h.pockets,ARRAY[family],layers);
 END IF;
 PERFORM public.kq_player_work_charge_at(p_user_id,.5,at_time);
 UPDATE public.kq_bed_habitat_history
 SET slot=h.slot,rest_slot=h.rest_slot,dry=h.dry,air=h.air,balanced=h.balanced,pressure=h.pressure,
   water_last=h.water_last,air_last=h.air_last,flower_fit=h.flower_fit,flower_active=h.flower_active,
   gallery_segments=h.gallery_segments,gallery_top=h.gallery_top,gallery_mid=h.gallery_mid,gallery_deep=h.gallery_deep,
   pockets=h.pockets,worm_life=h.worm_life,arthropod_life=h.arthropod_life,mycelium=h.mycelium,
   mulch_work_since=h.mulch_work_since,mulch_work_code=h.mulch_work_code,mulch_work=h.mulch_work
 WHERE user_id=p_user_id AND zone_id=z AND run_id=h.run_id;
 -- Let the existing checkpoint settle all indices at their existing
 -- projected levels first; subtract only from the selected family's index.
 -- This two-step write avoids the BEFORE trigger mistaking a new value that
 -- happens to equal the old stored value for an unmodified column.
 UPDATE public.kq_living_beds SET revision=revision+1 WHERE user_id=p_user_id AND zone_id=z;
 IF family='epigeic' THEN
  UPDATE public.kq_living_beds SET worm_points=greatest(1,worm_points-1) WHERE user_id=p_user_id AND zone_id=z;
 ELSIF family='springtails' THEN
  UPDATE public.kq_living_beds SET spring_points=greatest(1,spring_points-1) WHERE user_id=p_user_id AND zone_id=z;
 ELSIF family='woodlice' THEN
  UPDATE public.kq_living_beds SET woodlouse_points=greatest(1,woodlouse_points-1) WHERE user_id=p_user_id AND zone_id=z;
 END IF;
 INSERT INTO public.kq_medium_receipts VALUES(p_user_id,p_request_key,p_command);
 RETURN public.kq_medium_before_individual_relocation(p_user_id,NULL,NULL);
END $$;

DO $apply$
DECLARE fn regprocedure:='public.kq_bed_log_receipt()'::regprocedure; body text;
 a text:=$a$  WHEN 'bed-relocate-fauna' THEN k:='relocate';$a$;
 b text:=$b$  WHEN 'bed-relocate-fauna' THEN k:='relocate';
  WHEN 'bed-fauna-relocate-one' THEN k:='relocate'; detail:=(NEW.command->>'kind')||':'||(NEW.command->>'individualId');$b$;
BEGIN
 body:=pg_get_functiondef(fn);
 IF position(b in body)>0 THEN RETURN; END IF;
 IF length(body)-length(replace(body,a,''))<>length(a) THEN RAISE EXCEPTION 'kq_bed_individual_relocation_drift'; END IF;
 EXECUTE replace(body,a,b);
END $apply$;

REVOKE ALL ON FUNCTION public.kq_living_bed_snapshot_before_individual_relocation(uuid),public.kq_living_bed_snapshot(uuid),
 public.kq_medium_before_individual_relocation(uuid,uuid,jsonb),public.rpc_kq_medium(uuid,uuid,jsonb)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
