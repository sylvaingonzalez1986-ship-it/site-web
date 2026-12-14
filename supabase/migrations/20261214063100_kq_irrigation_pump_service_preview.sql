BEGIN;

-- Private candidate: three years of regular service, not three years of
-- continuously holding down a fourteen-second animation.
CREATE FUNCTION public.kq_irrigation_pump_fault(p_user uuid,p_key text,p_at timestamptz) RETURNS text
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT 'Centrale en panne. Arrose à la main en attendant.'
 FROM public.kq_irrigation_runtime_trial i
 WHERE i.user_id=p_user AND i.meter_key=p_key AND p_key LIKE 'asset:%'
   AND EXISTS(SELECT FROM public.kq_room_life_preview_accounts WHERE user_id=p_user)
   AND i.service_days>=CASE WHEN i.repaired_at IS NULL THEN 1095 ELSE 183 END
   AND public.kq_game_elapsed_seconds(coalesce(i.repaired_at,i.first_service_at),p_at,public.rpc_kq_game_clock_cutover())
     >=CASE WHEN i.repaired_at IS NULL THEN 1095*14400 ELSE 2628000 END
$$;
REVOKE ALL ON FUNCTION public.kq_irrigation_pump_fault(uuid,text,timestamptz) FROM PUBLIC,anon,authenticated,service_role;

DO $$
DECLARE def text; edit record;
BEGIN
 FOR edit IN SELECT * FROM (VALUES
 ('public.kq_irrigation_queue(uuid,jsonb,text,text,text,timestamptz,boolean)'::regprocedure,
  $old$ issue:=public.kq_irrigation_pass_reason(p_plan,link,tank,p_kind,need.area);$old$,
  $new$ issue:=coalesce(public.kq_irrigation_pump_fault(p_user,public.kq_irrigation_runtime_key(p_user,p_station),p_at),
     public.kq_irrigation_pass_reason(p_plan,link,tank,p_kind,need.area));$new$),
 ('public.kq_warehouse_station_water_settle(uuid,jsonb,timestamptz)'::regprocedure,
  $old$    supplied:=need.area;$old$,
  $new$    issue:=public.kq_irrigation_pump_fault(p_user,(SELECT c.room_life_meter_key
     FROM public.kq_warehouse_irrigation_cycles c WHERE c.user_id=p_user AND c.id=event.id),event.at);
   END IF;
   IF issue IS NULL THEN
    supplied:=need.area;$new$),
 ('public.kq_irrigation_snapshot(uuid,jsonb,timestamptz)'::regprocedure,
  $old$'status',CASE WHEN t.litres>0 THEN 'ready'$old$,
  $new$'status',CASE WHEN public.kq_irrigation_pump_fault(p_user,public.kq_irrigation_runtime_key(p_user,s.id),p_at) IS NOT NULL THEN 'broken'
   WHEN t.litres>0 THEN 'ready'$new$),
 ('public.kq_irrigation_command(uuid,jsonb,jsonb,uuid,timestamptz)'::regprocedure,
  $old$   IF kind NOT IN ('water','nutrition') THEN RAISE EXCEPTION 'kq_care_order_invalid'; END IF;$old$,
  $new$   IF public.kq_irrigation_pump_fault(p_user,public.kq_irrigation_runtime_key(p_user,station),p_at) IS NOT NULL
    THEN RAISE EXCEPTION 'kq_irrigation_pump_failed'; END IF;
   IF kind NOT IN ('water','nutrition') THEN RAISE EXCEPTION 'kq_care_order_invalid'; END IF;$new$),
 ('public.kq_irrigation_command(uuid,jsonb,jsonb,uuid,timestamptz)'::regprocedure,
  $old$   issue:=public.kq_irrigation_pass_reason(p_plan,link,tank,kind,need.area);$old$,
  $new$   issue:=coalesce(public.kq_irrigation_pump_fault(p_user,public.kq_irrigation_runtime_key(p_user,station),p_at),
     public.kq_irrigation_pass_reason(p_plan,link,tank,kind,need.area));$new$),
 ('public.kq_station_nutrition_quote(uuid,jsonb,jsonb,timestamptz)'::regprocedure,
  $old$ issue:=coalesce(
  CASE WHEN need.run_id IS NULL$old$,
  $new$ issue:=coalesce(
  public.kq_irrigation_pump_fault(p_user,public.kq_irrigation_runtime_key(p_user,station),p_at),
  CASE WHEN need.run_id IS NULL$new$)
 ) edits(target,before_text,after_text) LOOP
  def:=pg_get_functiondef(edit.target);
  IF length(def)-length(replace(def,edit.before_text,''))<>length(edit.before_text)
   THEN RAISE EXCEPTION 'irrigation pump service anchor changed: %',edit.target; END IF;
  EXECUTE replace(def,edit.before_text,edit.after_text);
 END LOOP;
END $$;

COMMIT;
