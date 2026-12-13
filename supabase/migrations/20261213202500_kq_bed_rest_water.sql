BEGIN;
ALTER TABLE public.kq_bed_habitat_history
 ADD COLUMN rest_anchor_at timestamptz,
 ADD COLUMN rest_anchor_slot int NOT NULL DEFAULT 0 CHECK(rest_anchor_slot>=0);

-- On watering, preserve all completed slots and begin a fresh interval for
-- the new moisture level; the next read cannot backdate the intervention.
DO $apply$
DECLARE fn text; body text; a text; b text; patch jsonb;
BEGIN
 FOR fn,patch IN SELECT * FROM (VALUES
 ('public.kq_bed_rest_project(public.kq_bed_habitat_history,public.kq_living_beds,timestamptz)',jsonb_build_array(
  jsonb_build_array(' target int;', ' anchor_at timestamptz:=coalesce(h.rest_anchor_at,h.closed_at); anchor_slot int:=h.rest_anchor_slot; target int;'),
  jsonb_build_array('p_at<h.closed_at','p_at<anchor_at'),
  jsonb_build_array('floor(public.kq_game_elapsed_seconds(h.closed_at,p_at,cut)/21600)',
   'anchor_slot+floor(public.kq_game_elapsed_seconds(anchor_at,p_at,cut)/21600)'),
  jsonb_build_array('public.kq_game_elapsed_deadline(h.closed_at,i*21600::numeric,cut)',
   'public.kq_game_elapsed_deadline(anchor_at,(i-anchor_slot)*21600::numeric,cut)'),
  jsonb_build_array('sample_h.since:=h.closed_at;', 'sample_h.since:=anchor_at;'),
  jsonb_build_array('sample_h,b,0,false,target,i,true,cut','sample_h,b,0,false,target-anchor_slot,i-anchor_slot,true,cut'),
  jsonb_build_array('public.kq_game_elapsed_deadline(h.closed_at,target*21600::numeric,cut)',
   'public.kq_game_elapsed_deadline(anchor_at,(target-anchor_slot)*21600::numeric,cut)'),
  jsonb_build_array('sample_h,b,water,covered_now,i,i,water<42,cut',
   'sample_h,b,water,covered_now,i-anchor_slot,i-anchor_slot,water<42,cut'))),
 ('public.kq_bed_habitat_checkpoint()',jsonb_build_array(
  jsonb_build_array('slot=0,rest_slot=0,','slot=0,rest_slot=0,rest_anchor_at=NULL,rest_anchor_slot=0,'))),
 ('public.kq_bed_habitat_summary(public.kq_living_beds,timestamptz)',jsonb_build_array(
  jsonb_build_array($s$'restSamples',CASE WHEN h.closed_at IS NOT NULL AND h.worm_life IS NOT NULL THEN h.rest_slot END,$s$,
   $s$'restSamples',CASE WHEN h.closed_at IS NOT NULL AND h.worm_life IS NOT NULL THEN h.rest_slot END,
     'restWateredAt',h.rest_anchor_at,'restWaterMinutes',CASE WHEN h.closed_at IS NOT NULL AND h.worm_life IS NOT NULL THEN 30*b.area END,$s$)))
 ) AS patches(target,changes)
 LOOP
  body:=pg_get_functiondef(fn::regprocedure);
  FOR a,b IN SELECT x->>0,x->>1 FROM jsonb_array_elements(patch) x LOOP
   IF length(body)-length(replace(body,a,''))<>length(a) THEN RAISE EXCEPTION 'kq_bed_rest_water_drift: % / %',fn,a; END IF;
   body:=replace(body,a,b);
  END LOOP;
  EXECUTE body;
 END LOOP;
END $apply$;

ALTER FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) RENAME TO kq_medium_before_rest_water;
CREATE FUNCTION public.rpc_kq_medium(p_user_id uuid,p_request_key uuid,p_command jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 z text:=p_command->>'zoneId'; original jsonb; at_time timestamptz;
 b public.kq_living_beds%rowtype; h public.kq_bed_habitat_history%rowtype;
 work int; water int; new_water int; next_pockets jsonb; air_index int;
BEGIN
 IF p_command->>'action' IS DISTINCT FROM 'bed-water-rest' THEN
  RETURN public.kq_medium_before_rest_water(p_user_id,p_request_key,p_command);
 END IF;
 IF p_user_id IS NULL OR p_request_key IS NULL OR z IS NULL OR length(z) NOT BETWEEN 1 AND 80
 THEN RAISE EXCEPTION 'kq_medium_invalid'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 SELECT command INTO original FROM public.kq_medium_receipts WHERE user_id=p_user_id AND request_key=p_request_key;
 IF FOUND THEN
  IF original IS DISTINCT FROM p_command THEN RAISE EXCEPTION 'kq_medium_replay'; END IF;
  RETURN public.kq_medium_before_rest_water(p_user_id,NULL,NULL);
 END IF;
 PERFORM 1 FROM public.kq_equipment_wallets WHERE user_id=p_user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'kq_medium_profile'; END IF;
 PERFORM 1 FROM public.kq_staff_accounts WHERE user_id=p_user_id FOR UPDATE;
 SELECT * INTO b FROM public.kq_living_beds WHERE user_id=p_user_id AND zone_id=z FOR UPDATE;
 IF NOT FOUND OR b.active_run IS NOT NULL OR p_command->'expectedRevision' IS DISTINCT FROM to_jsonb(b.revision)
 THEN RAISE EXCEPTION 'kq_bed_plan_changed'; END IF;
 IF NOT EXISTS(SELECT FROM public.kq_warehouse_layouts w WHERE w.user_id=p_user_id AND public.kq_living_bed_installed(w.state,z,b.area))
 THEN RAISE EXCEPTION 'kq_bed_unavailable'; END IF;
 work:=30*b.area;
 IF p_command->'expectedMinutes' IS DISTINCT FROM to_jsonb(work) THEN RAISE EXCEPTION 'kq_medium_price'; END IF;
 IF work>720 THEN RAISE EXCEPTION 'player_work_exhausted'; END IF;

 at_time:=clock_timestamp();
 PERFORM public.kq_bed_rest_checkpoint(b,at_time);
 SELECT * INTO h FROM public.kq_bed_habitat_history WHERE user_id=p_user_id AND zone_id=z AND closed_at IS NOT NULL
  AND worm_life IS NOT NULL AND water_last IS NOT NULL AND closed_at<=at_time
  AND coalesce(rest_anchor_at,closed_at)<=at_time FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'kq_bed_rest_unknown'; END IF;
 water:=h.water_last;
 IF water>=72 THEN RAISE EXCEPTION 'kq_bed_rest_wet'; END IF;
 PERFORM public.kq_player_work_charge_at(p_user_id,work::numeric/60,at_time);
 -- An abstract dose in game-index points, not a physical volume.
 new_water:=least(72,water+24);
 next_pockets:=public.kq_bed_pockets_step(h.pockets,new_water,0,ARRAY[0,0,0],
  ARRAY[least(h.gallery_top,h.gallery_mid)::int,h.gallery_deep::int],false);
 air_index:=least(100,public.kq_bed_habitat_air(coalesce((b.mix#>>'{profile,air}')::int,50),new_water)
  +public.kq_bed_gallery_air(h,new_water));
 UPDATE public.kq_bed_habitat_history SET water_last=new_water,air_last=air_index,
  rest_anchor_at=at_time,rest_anchor_slot=h.rest_slot,
  pockets=coalesce(h.pockets,next_pockets)||jsonb_build_object('water',next_pockets->'water'),
  pressure=CASE WHEN new_water<42 THEN 'dry' WHEN air_index<30 THEN 'air' ELSE 'none' END
 WHERE user_id=p_user_id AND zone_id=z;
 UPDATE public.kq_living_beds SET revision=revision+1 WHERE user_id=p_user_id AND zone_id=z;
 INSERT INTO public.kq_medium_receipts VALUES(p_user_id,p_request_key,p_command);
 RETURN public.kq_medium_before_rest_water(p_user_id,NULL,NULL);
END $$;

REVOKE ALL ON FUNCTION public.kq_medium_before_rest_water(uuid,uuid,jsonb),public.rpc_kq_medium(uuid,uuid,jsonb)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
