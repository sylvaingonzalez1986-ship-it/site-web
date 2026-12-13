BEGIN;
-- Manual runs can use the existing paid/collected/stored layer interventions.
-- Settle the prior conditions at the action boundary before the change.
DO $apply$
DECLARE body text; a text; b text; patch jsonb; target text;
BEGIN
 FOR target,patch IN SELECT * FROM (VALUES
 ('public.kq_medium_before_decomposers(uuid,uuid,jsonb)',jsonb_build_array(
  jsonb_build_array('m record; work int;', 'r public.kq_runs%rowtype; water_boundary numeric; next_cover jsonb; m record; work int;'),
  jsonb_build_array('SELECT * INTO b FROM public.kq_living_beds WHERE user_id=p_user_id AND zone_id=z FOR UPDATE;', $sql$
 -- Retain the wallet -> staff -> run -> bed order used by culture work.
 IF act IN ('bed-mulch','bed-mulch-remove') THEN
  PERFORM 1 FROM public.kq_staff_accounts WHERE user_id=p_user_id FOR UPDATE;
  SELECT rr.* INTO r FROM public.kq_runs rr
   JOIN public.kq_living_beds current_bed ON current_bed.active_run=rr.id AND current_bed.user_id=rr.user_id
   WHERE current_bed.user_id=p_user_id AND current_bed.zone_id=z AND rr.warehouse_zone_id=z
    AND rr.campaign_id IS NULL AND rr.status='active'
    AND coalesce((rr.state->>'stageIndex')::int,0)<5
    AND NOT coalesce((rr.state->>'cultureDead')::boolean,false)
    AND NOT coalesce(rr.state->>'phase'='complete',false)
   FOR UPDATE OF rr;
 END IF;
 SELECT * INTO b FROM public.kq_living_beds WHERE user_id=p_user_id AND zone_id=z FOR UPDATE;
 $sql$),
  jsonb_build_array('IF NOT FOUND OR b.active_run IS NOT NULL OR p_command', $sql$
 IF NOT FOUND OR (b.active_run IS NOT NULL AND (
   r.id IS DISTINCT FROM b.active_run OR b.care_due OR (b.covered AND b.mulch_code IS NULL)
   OR r.warehouse_water_at>at_time)) OR p_command$sql$),
  jsonb_build_array('IF act=''bed-mulch-remove'' THEN'||chr(10)||'  UPDATE public.kq_living_beds', $sql$
 IF r.id IS NOT NULL THEN
  water_boundary:=public.kq_bed_habitat_water(r,at_time);
 END IF;
 IF act='bed-mulch-remove' THEN
  UPDATE public.kq_living_beds$sql$),
  jsonb_build_array('INSERT INTO public.kq_medium_receipts VALUES(p_user_id,p_request_key,p_command);', $sql$
 IF r.id IS NOT NULL THEN
  IF act='bed-mulch' THEN
   SELECT jsonb_build_object('zoneId',z,'until',live.mulch_until,'slow',m.slow) INTO next_cover
   FROM public.kq_living_beds live WHERE live.user_id=p_user_id AND live.zone_id=z;
  END IF;
  -- Previous ecology is already settled by the bed BEFORE trigger. Restart
  -- only the water integral, anchored at exactly the old water level.
  UPDATE public.kq_runs SET state=(r.state-'livingBedMulch')
    ||CASE WHEN next_cover IS NOT NULL THEN jsonb_build_object('livingBedMulch',next_cover) ELSE '{}'::jsonb END,
   warehouse_water_at=at_time,warehouse_water_percent=water_boundary,
   updated_at=greatest(at_time,r.updated_at+interval '1 microsecond')
  WHERE id=r.id AND user_id=p_user_id;
 END IF;
 INSERT INTO public.kq_medium_receipts VALUES(p_user_id,p_request_key,p_command);
 $sql$))),
 ('public.kq_living_bed_snapshot(uuid)',jsonb_build_array(
  jsonb_build_array($s$'mulchStock',$s$,$s$'mulchDuringCulture',true,'mulchStock',$s$)))
 ) AS patches(fn,changes)
 LOOP
  body:=pg_get_functiondef(target::regprocedure);
  FOR a,b IN SELECT x->>0,x->>1 FROM jsonb_array_elements(patch) x LOOP
   IF length(body)-length(replace(body,a,''))<>length(a) THEN RAISE EXCEPTION 'kq_live_mulch_drift: % / %',target,a; END IF;
   body:=replace(body,a,b);
  END LOOP;
  EXECUTE body;
 END LOOP;
END $apply$;
COMMIT;
