BEGIN;
SET LOCAL lock_timeout='5s';

-- No backfill. Pair only the profiles measured around the same successful
-- crop refill. An aggregated row shows the last measured passage, not the
-- net change across the whole series.
DO $apply$
DECLARE body text; needle text; replacement text;
BEGIN
 body:=replace(pg_get_functiondef('public.kq_bed_log_action(uuid,text,text,text,timestamptz)'::regprocedure),E'\r\n',E'\n');
 needle:='public.kq_bed_log_action(owner_id uuid, zone text, event_kind text, event_detail text, event_at timestamp with time zone)';
 IF length(body)-length(replace(body,needle,''))<>length(needle)
  THEN RAISE EXCEPTION 'kq_bed_water_profile_signature_drift'; END IF;
 body:=replace(body,needle,'public.kq_bed_log_profiled_action(owner_id uuid, zone text, event_kind text, event_detail text, event_at timestamp with time zone, before_layers jsonb)');
 needle:=' INSERT INTO public.kq_bed_timeline AS t(user_id,zone_id,events)';
 replacement:=$s$ IF jsonb_typeof(before_layers)='array' AND jsonb_typeof(habitat#>'{pockets,water}')='array' AND (coalesce((habitat->>'samples')::int,0)>0 OR coalesce((habitat->>'restSamples')::int,0)>0) THEN
  item:=item||jsonb_build_object('waterLayers',jsonb_build_object('before',before_layers,'after',habitat#>'{pockets,water}'));
 END IF;
 INSERT INTO public.kq_bed_timeline AS t(user_id,zone_id,events)$s$;
 IF length(body)-length(replace(body,needle,''))<>length(needle)
  THEN RAISE EXCEPTION 'kq_bed_water_profile_log_drift'; END IF;
 EXECUTE replace(body,needle,replacement);

 body:=replace(pg_get_functiondef('public.kq_bed_log_push(jsonb,jsonb)'::regprocedure),E'\r\n',E'\n');
 needle:=$s$item:=item-ARRAY['water','worms','woodlice','springtails'];$s$;
 IF length(body)-length(replace(body,needle,''))<>length(needle)
  THEN RAISE EXCEPTION 'kq_bed_water_profile_order_drift'; END IF;
 EXECUTE replace(body,needle,$s$item:=item-ARRAY['water','worms','woodlice','springtails','waterLayers'];$s$);

 body:=replace(pg_get_functiondef('public.kq_warehouse_care_apply_water(uuid,timestamptz,int,int,int,int)'::regprocedure),E'\r\n',E'\n');
 needle:=$s$DECLARE affected_user uuid; affected_zone text;
 BEGIN$s$;
 replacement:=$s$DECLARE affected_user uuid; affected_zone text; before_layers jsonb;
 BEGIN
 IF p_area>0 AND p_served>0 AND p_water<p_target THEN
  SELECT CASE WHEN (profile.habitat->>'samples')::int>0 THEN profile.habitat#>'{pockets,water}' END INTO before_layers
  FROM public.kq_runs r
  JOIN public.kq_living_beds b ON b.user_id=r.user_id AND b.zone_id=r.warehouse_zone_id AND b.active_run=r.id
  JOIN public.kq_bed_habitat_history h ON h.user_id=b.user_id AND h.zone_id=b.zone_id AND h.run_id=r.id
  CROSS JOIN LATERAL (SELECT public.kq_bed_habitat_summary(b,p_at) habitat OFFSET 0) profile
  WHERE r.id=p_run AND r.status='active' AND r.campaign_id IS NULL AND (r.warehouse_water_at IS NULL OR r.warehouse_water_at<=p_at)
   AND h.closed_at IS NULL AND h.since<=p_at
   AND public.kq_game_elapsed_seconds(h.since,p_at,public.rpc_kq_game_clock_cutover())>=h.slot*21600::numeric FOR UPDATE OF r;
 END IF;$s$;
 IF length(body)-length(replace(body,needle,''))<>length(needle)
  THEN RAISE EXCEPTION 'kq_bed_water_profile_refill_drift'; END IF;
 body:=replace(body,needle,replacement);
 needle:=$s$PERFORM public.kq_bed_log_action(affected_user,affected_zone,'water','crop',p_at);$s$;
 IF length(body)-length(replace(body,needle,''))<>length(needle)
  THEN RAISE EXCEPTION 'kq_bed_water_profile_receipt_drift'; END IF;
 replacement:=$s$-- Settle the observed impulse into the same bounded pocket state used
  -- by the ecological tick. Do not advance the slot, ages, or resource clocks.
  IF jsonb_typeof(before_layers)='array' THEN
   UPDATE public.kq_bed_habitat_history h SET
    pockets=jsonb_set(h.pockets,'{water}',public.kq_bed_pockets_step(h.pockets,round(r.warehouse_water_percent)::int,
     0,ARRAY[0,0,0],ARRAY[least(h.gallery_top,h.gallery_mid)::int,h.gallery_deep::int],false)->'water'),
    water_last=round(r.warehouse_water_percent)::int
   FROM public.kq_runs r WHERE r.id=p_run AND h.run_id=r.id AND h.user_id=affected_user
    AND h.zone_id=affected_zone AND h.closed_at IS NULL AND h.pockets->'water'=before_layers;
  END IF;
  PERFORM public.kq_bed_log_profiled_action(affected_user,affected_zone,'water','crop',p_at,before_layers);$s$;
 EXECUTE replace(body,needle,replacement);

 -- A resting refill already writes its actual pockets; capture its old
 -- authoritative profile from the command rather than sampling again.
 body:=replace(pg_get_functiondef('public.kq_bed_log_receipt()'::regprocedure),E'\r\n',E'\n');
 needle:=$s$WHEN 'bed-water-rest' THEN k:='water'; detail:='rest';$s$;
 IF length(body)-length(replace(body,needle,''))<>length(needle)
  THEN RAISE EXCEPTION 'kq_bed_water_profile_rest_receipt_drift'; END IF;
 EXECUTE replace(body,needle,$s$WHEN 'bed-water-rest' THEN RETURN NULL;$s$);

 body:=replace(pg_get_functiondef('public.kq_medium_before_arthropod_reseed(uuid,uuid,jsonb)'::regprocedure),E'\r\n',E'\n');
 needle:=$s$INSERT INTO public.kq_medium_receipts VALUES(p_user_id,p_request_key,p_command);$s$;
 IF length(body)-length(replace(body,needle,''))<>length(needle)
  THEN RAISE EXCEPTION 'kq_bed_water_profile_rest_command_drift'; END IF;
 EXECUTE replace(body,needle,needle||$s$
 PERFORM public.kq_bed_log_profiled_action(p_user_id,z,'water','rest',at_time,h.pockets->'water');$s$);
END $apply$;
REVOKE ALL ON FUNCTION public.kq_bed_log_profiled_action(uuid,text,text,text,timestamptz,jsonb)
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
