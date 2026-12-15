BEGIN;

-- Future visits use the same work ledger as the immediate action. The existing
-- settlement gives the soil water only when the visit completes.
ALTER TABLE public.kq_warehouse_cleaning_work
 ADD COLUMN care_planned_at timestamptz,
 ADD CONSTRAINT kq_manual_water_planned_kind CHECK (
  care_planned_at IS NULL OR (step='water' AND care_status IS NOT NULL AND care_planned_at=queued_at));
DROP INDEX public.kq_warehouse_one_pending_care_per_kind;
CREATE UNIQUE INDEX kq_warehouse_one_pending_care_per_kind
 ON public.kq_warehouse_cleaning_work(user_id,run_id,step)
 WHERE care_status IN ('queued','active') AND care_planned_at IS NULL;
CREATE INDEX kq_manual_water_future_queue
 ON public.kq_warehouse_cleaning_work(user_id,care_planned_at,position)
 WHERE care_status='queued' AND care_planned_at IS NOT NULL;

CREATE FUNCTION public.kq_manual_water_plan(p_user uuid,p_plan jsonb,p_command jsonb,p_order uuid,p_at timestamptz)
RETURNS void LANGUAGE plpgsql SET search_path='' AS $$
DECLARE
 zone text:=p_command->>'zoneId'; actor text:=p_command->>'actorId'; cadence int; visits int;
 n record; slot timestamptz; position_no bigint; replaced uuid;
BEGIN
 IF NOT coalesce(length(btrim(zone)) BETWEEN 1 AND 80,false) THEN RAISE EXCEPTION 'kq_care_order_invalid'; END IF;
 IF p_command->>'action'='cancel-water-plan' THEN
  IF NOT coalesce(p_command->>'orderId' ~* '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$',false)
   THEN RAISE EXCEPTION 'kq_care_order_invalid'; END IF;
  UPDATE public.kq_warehouse_cleaning_work SET care_status='cancelled',reason=NULL,care_resolved_at=p_at
   WHERE user_id=p_user AND zone_id=zone AND order_id=(p_command->>'orderId')::uuid
    AND care_planned_at IS NOT NULL AND care_status='queued';
  IF NOT FOUND THEN RAISE EXCEPTION 'kq_care_order_mission_started'; END IF;
  RETURN;
 END IF;
 IF NOT coalesce(actor ~ '^(player|employee:[a-zA-Z0-9_-]{1,128})$',false)
  OR jsonb_typeof(p_command->'intervalDays') IS DISTINCT FROM 'number'
  OR jsonb_typeof(p_command->'count') IS DISTINCT FROM 'number'
  OR p_command->>'intervalDays' NOT IN ('1','2','3')
  OR p_command->>'count' NOT IN ('1','2','3','4','5','6','7') THEN RAISE EXCEPTION 'kq_care_order_invalid'; END IF;
 cadence:=(p_command->>'intervalDays')::int; visits:=(p_command->>'count')::int;
 SELECT * INTO n FROM public.kq_warehouse_care_needs(p_user,p_at) live WHERE live.zone_id=zone;
 IF NOT FOUND THEN RAISE EXCEPTION 'kq_care_order_zone'; END IF;
 IF NOT public.kq_warehouse_zone_work_access(p_plan,zone) THEN RAISE EXCEPTION 'kq_manual_water_no_access'; END IF;
 IF actor<>'player' AND NOT EXISTS(SELECT FROM public.kq_staff_accounts s
  CROSS JOIN LATERAL jsonb_array_elements(s.state->'employees') e
  WHERE s.user_id=p_user AND 'employee:'||(e->>'id')=actor AND e->>'status'='active')
 THEN RAISE EXCEPTION 'kq_manual_water_no_operator'; END IF;
 -- Replan under the same account lock and transaction. A refused replacement
 -- rolls back the cancellation; visits already started keep their original ledger.
 IF p_command ? 'replacesOrderId' THEN
  IF NOT coalesce(p_command->>'replacesOrderId' ~* '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$',false)
   THEN RAISE EXCEPTION 'kq_care_order_invalid'; END IF;
  replaced:=(p_command->>'replacesOrderId')::uuid;
  UPDATE public.kq_warehouse_cleaning_work SET care_status='cancelled',reason=NULL,care_resolved_at=p_at
   WHERE user_id=p_user AND zone_id=zone AND run_id=n.run_id AND order_id=replaced
    AND care_planned_at>p_at AND care_status='queued';
  IF NOT FOUND THEN RAISE EXCEPTION 'kq_care_order_mission_started'; END IF;
 END IF;
 IF EXISTS(SELECT FROM public.kq_warehouse_cleaning_work w WHERE w.user_id=p_user AND w.run_id=n.run_id
  AND w.care_planned_at IS NOT NULL AND w.care_status IN ('queued','active') AND w.order_id IS DISTINCT FROM replaced)
 THEN RAISE EXCEPTION 'kq_manual_water_already_planned'; END IF;
 IF (SELECT count(*) FROM public.kq_warehouse_cleaning_work WHERE user_id=p_user AND care_status IN ('queued','active'))+visits>100
 THEN RAISE EXCEPTION 'kq_care_order_queue_full'; END IF;
 SELECT coalesce(max(position),0) INTO position_no FROM public.kq_warehouse_cleaning_work WHERE user_id=p_user;
 FOR i IN 1..visits LOOP
  slot:=public.kq_game_elapsed_deadline(p_at,i*cadence*14400,public.rpc_kq_game_clock_cutover());
  INSERT INTO public.kq_warehouse_cleaning_work
   (user_id,request_key,step,actor,run_id,zone_id,order_id,position,queued_at,care_status,care_planned_at)
   VALUES(p_user,gen_random_uuid(),'water',actor,n.run_id,zone,p_order,position_no+i,slot,'queued',slot);
 END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.kq_manual_water_plan(uuid,jsonb,jsonb,uuid,timestamptz) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION pg_temp.kq_manual_plan_patch(target regprocedure, old_text text, new_text text, occurrences int DEFAULT 1)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE body text:=replace(pg_get_functiondef(target),chr(13),'');
BEGIN
 IF length(body)-length(replace(body,old_text,''))<>length(old_text)*occurrences
 THEN RAISE EXCEPTION 'manual_water_plan_anchor: % (%)',target,old_text; END IF;
 EXECUTE replace(body,old_text,new_text);
END $$;

SELECT pg_temp.kq_manual_plan_patch('public.rpc_kq_warehouse_care_orders(uuid,jsonb)',
 $old$'cycle','program','station')$old$,$new$'cycle','program','station','schedule-water','cancel-water-plan')$new$);
SELECT pg_temp.kq_manual_plan_patch('public.rpc_kq_warehouse_care_orders(uuid,jsonb)',
 $old$IF action='enqueue' THEN
    PERFORM public.kq_station_nutrition_enqueue$old$,
 $new$IF action IN ('schedule-water','cancel-water-plan') THEN
    PERFORM public.kq_manual_water_plan(p_user_id,plan,p_command,request,at);
   ELSIF action='enqueue' THEN
    PERFORM public.kq_station_nutrition_enqueue$new$);

SELECT pg_temp.kq_manual_plan_patch('public.kq_warehouse_care_settle(uuid,jsonb,timestamptz,boolean)',
 $old$SELECT * INTO work FROM public.kq_warehouse_cleaning_work WHERE user_id=p_user AND care_status='queued' ORDER BY position LIMIT 1;$old$,
 $new$SELECT * INTO work FROM (
   (SELECT * FROM public.kq_warehouse_cleaning_work WHERE user_id=p_user AND care_status='queued'
    AND care_planned_at IS NULL ORDER BY position LIMIT 1)
   UNION ALL
   (SELECT * FROM public.kq_warehouse_cleaning_work WHERE user_id=p_user AND care_status='queued'
    AND care_planned_at IS NOT NULL ORDER BY care_planned_at,position LIMIT 1)
  ) candidates ORDER BY queued_at,position LIMIT 1;$new$);
SELECT pg_temp.kq_manual_plan_patch('public.kq_warehouse_care_settle(uuid,jsonb,timestamptz,boolean)',
 $old$deadline:=work.queued_at+interval '24 hours';$old$,
 $new$deadline:=CASE WHEN work.care_planned_at IS NULL THEN work.queued_at+interval '24 hours'
   ELSE public.kq_game_elapsed_deadline(origin,public.kq_player_work_day(p_user,work.care_planned_at)*14400,
    public.rpc_kq_game_clock_cutover())-interval '1 millisecond' END;$new$);
SELECT pg_temp.kq_manual_plan_patch('public.kq_warehouse_care_settle(uuid,jsonb,timestamptz,boolean)',
 $old$reason='Aucun créneau disponible dans les 24 heures suivant la demande.',care_resolved_at=deadline$old$,
 $new$reason=CASE WHEN work.care_planned_at IS NULL THEN 'Aucun créneau disponible dans les 24 heures suivant la demande.'
      ELSE 'Aucun créneau disponible ce jour de jeu.' END,care_resolved_at=deadline$new$);
SELECT pg_temp.kq_manual_plan_patch('public.kq_warehouse_care_settle(uuid,jsonb,timestamptz,boolean)',
 $old$finish:=works+work_interval;$old$,
 $new$finish:=works+work_interval;
   IF work.care_planned_at IS NOT NULL AND finish>deadline THEN
    UPDATE public.kq_warehouse_cleaning_work SET care_status='blocked',
     reason='Aucun créneau disponible ce jour de jeu.',care_resolved_at=starts
     WHERE user_id=p_user AND request_key=work.request_key;
    CONTINUE missions;
   END IF;$new$);

SELECT pg_temp.kq_manual_plan_patch('public.kq_warehouse_care_settle(uuid,jsonb,timestamptz,boolean)',
 $old$starts:=origin+public.kq_player_work_day(p_user,starts)*interval '4 hours';$old$,
 $new$starts:=CASE WHEN work.care_planned_at IS NULL THEN origin+public.kq_player_work_day(p_user,starts)*interval '4 hours'
     ELSE public.kq_game_elapsed_deadline(origin,public.kq_player_work_day(p_user,starts)*14400,
      public.rpc_kq_game_clock_cutover()) END;$new$);

SELECT pg_temp.kq_manual_plan_patch('public.kq_warehouse_care_snapshot(uuid,jsonb,timestamptz)',
 $old$AND w.step='water' AND w.care_status IN ('queued','active')),$old$,
 $new$AND w.step='water' AND w.care_status IN ('queued','active')
    AND (w.care_planned_at IS NULL OR w.care_status='active' OR w.care_planned_at<=p_at)
    ORDER BY (w.care_status='active') DESC,w.queued_at,w.position LIMIT 1),$new$);
SELECT pg_temp.kq_manual_plan_patch('public.kq_warehouse_care_snapshot(uuid,jsonb,timestamptz)',
 $old$'reason',w.reason,'startsAt',w.starts_at,$old$,
 $new$'reason',w.reason,'plannedAt',w.care_planned_at,'startsAt',w.starts_at,$new$);
SELECT pg_temp.kq_manual_plan_patch('public.kq_warehouse_care_quote(uuid,jsonb,text,jsonb,timestamptz,text)',
 $old$AND w.step=p_kind AND w.care_status IN ('queued','active'))$old$,
 $new$AND w.step=p_kind AND w.care_status IN ('queued','active')
    AND (w.care_planned_at IS NULL OR w.care_status='active' OR w.care_planned_at<=p_at))$new$);
SELECT pg_temp.kq_manual_plan_patch('public.kq_warehouse_care_quote(uuid,jsonb,text,jsonb,timestamptz,text)',
 $old$AND (w.ends_at IS NOT NULL OR w.care_status='queued')$old$,
 $new$AND (w.ends_at IS NOT NULL OR w.care_status='queued')
   AND (w.care_planned_at IS NULL OR w.care_status<>'queued' OR w.care_planned_at<=p_at)$new$);

SELECT pg_temp.kq_manual_plan_patch('public.kq_warehouse_manual_care_orders(uuid,jsonb)',
 $old$  ELSE
   IF p_command->>'direction'='up' THEN$old$,
 $new$  ELSE
   IF mission.care_planned_at IS NOT NULL THEN RAISE EXCEPTION 'kq_care_order_invalid'; END IF;
   IF p_command->>'direction'='up' THEN$new$);
SELECT pg_temp.kq_manual_plan_patch('public.kq_warehouse_manual_care_orders(uuid,jsonb)',
 $old$care_status='queued' AND position$old$,
 $new$care_status='queued' AND care_planned_at IS NULL AND position$new$,3);

COMMIT;
