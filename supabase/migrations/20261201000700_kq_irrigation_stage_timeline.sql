BEGIN;

-- Take a single timestamp after the existing equipment lock. Both campaign
-- member anchors and the irrigation events then use the same stage boundary.
CREATE FUNCTION public.kq_irrigation_before_culture_transition(p_user uuid) RETURNS void
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE plan jsonb; transition_at timestamptz:=clock_timestamp();
BEGIN
 SELECT state INTO plan FROM public.kq_warehouse_layouts WHERE user_id=p_user;
 IF plan IS NULL THEN RETURN; END IF;
 PERFORM set_config('kq.irrigation_transition_at',transition_at::text,true);
 PERFORM public.kq_warehouse_care_settle(p_user,plan,transition_at,false);
END $$;

DO $migration$
DECLARE target regprocedure; body text;
 anchor text:='  no_work:=(false);';
 stage_clock text:='at timestamptz:=clock_timestamp();';
BEGIN
 FOREACH target IN ARRAY ARRAY[
  'public.rpc_kq_update_run_state(uuid,uuid,timestamptz,text,jsonb,jsonb)'::regprocedure,
  'public.rpc_kq_update_campaign_state(uuid,uuid,timestamptz,text,jsonb,jsonb)'::regprocedure
 ] LOOP
  body:=pg_get_functiondef(target);
  IF length(body)-length(replace(body,anchor,''))<>length(anchor)
   OR position('pg_advisory_xact_lock' IN split_part(body,anchor,1))=0
   THEN RAISE EXCEPTION 'irrigation_culture_transition_anchor: %',target; END IF;
  EXECUTE replace(body,anchor,$change$  IF p_action IN ('resolve','advance') THEN
   PERFORM public.kq_irrigation_before_culture_transition(p_user_id);
  END IF;
$change$||anchor);
 END LOOP;
 body:=pg_get_functiondef('public.kq_warehouse_water_before_stage()'::regprocedure);
 IF length(body)-length(replace(body,stage_clock,''))<>length(stage_clock)
  THEN RAISE EXCEPTION 'irrigation_stage_clock_anchor'; END IF;
 EXECUTE replace(body,stage_clock,$change$at timestamptz:=
  coalesce(nullif(current_setting('kq.irrigation_transition_at',true),'')::timestamptz,clock_timestamp());$change$);
END $migration$;

REVOKE ALL ON FUNCTION public.kq_irrigation_before_culture_transition(uuid) FROM PUBLIC,anon,authenticated,service_role;

COMMIT;
