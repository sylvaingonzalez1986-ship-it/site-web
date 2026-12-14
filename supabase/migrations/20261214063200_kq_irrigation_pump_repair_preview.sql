BEGIN;

CREATE FUNCTION public.kq_irrigation_pump_asset(who uuid,wanted text) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT a FROM public.kq_warehouse_layouts w
 CROSS JOIN LATERAL jsonb_array_elements(coalesce(w.culture_assets,'[]'::jsonb)) a
 WHERE w.user_id=who AND a->>'id'=wanted AND a->'pumpMeter'='1'::jsonb
  AND EXISTS(SELECT FROM jsonb_array_elements(coalesce(w.state->'stationPlacements','[]'::jsonb)) s
    WHERE s->>'assetId'=wanted AND public.kq_irrigation_runtime_key(who,s->>'id')='asset:'||wanted)
$$;

CREATE FUNCTION public.kq_irrigation_pump_view(who uuid,wanted text,tick timestamptz) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_build_object('assetId',wanted,'revision',coalesce(m.revision,0),
  'usedSeconds',q.total-r.remaining,'remainingSeconds',r.remaining,'usableSeconds',q.total,'operational',r.remaining>0)
 FROM (SELECT 'asset:'||wanted AS key) k
 LEFT JOIN public.kq_irrigation_runtime_trial m ON m.user_id=who AND m.meter_key=k.key
 CROSS JOIN LATERAL (SELECT CASE WHEN m.repaired_at IS NULL THEN 1095*14400 ELSE 2628000 END AS total) q
 CROSS JOIN LATERAL (SELECT CASE WHEN public.kq_irrigation_pump_fault(who,k.key,tick) IS NOT NULL THEN 0
  ELSE greatest(1,q.total-coalesce(m.service_days,0)*14400) END AS remaining) r
 WHERE public.kq_irrigation_pump_asset(who,wanted) IS NOT NULL
$$;

CREATE FUNCTION public.kq_irrigation_pump_reset(who uuid,wanted text,tick timestamptz) RETURNS jsonb
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE plan jsonb; station text; meter text:='asset:'||wanted;
BEGIN
 SELECT w.state INTO plan FROM public.kq_warehouse_layouts w WHERE w.user_id=who FOR UPDATE;
 SELECT s->>'id' INTO station FROM jsonb_array_elements(coalesce(plan->'stationPlacements','[]'::jsonb)) s
  WHERE s->>'assetId'=wanted AND public.kq_irrigation_runtime_key(who,s->>'id')=meter;
 IF station IS NULL THEN RAISE EXCEPTION 'room_life_machine_unavailable'; END IF;
 IF public.kq_irrigation_pump_fault(who,meter,tick) IS NULL THEN RAISE EXCEPTION 'room_life_still_operational'; END IF;
 -- Only this physical unit is reset. Cancel every unresolved pre-repair pass
 -- rather than applying any old water or additions after restoring service.
 PERFORM public.kq_irrigation_interrupt(who,station,NULL,tick,'Passage non repris après réparation.',false);
 UPDATE public.kq_warehouse_irrigation_links SET next_at=NULL,program_kind=NULL,block_reason=NULL
  WHERE user_id=who AND station_id=station;
 UPDATE public.kq_irrigation_runtime_trial SET repaired_at=tick,service_days=0,last_service_day=-1,revision=revision+1
  WHERE user_id=who AND meter_key=meter;
 RETURN public.kq_irrigation_pump_view(who,wanted,tick);
END $$;

REVOKE ALL ON FUNCTION public.kq_irrigation_pump_asset(uuid,text),public.kq_irrigation_pump_view(uuid,text,timestamptz),
 public.kq_irrigation_pump_reset(uuid,text,timestamptz) FROM PUBLIC,anon,authenticated,service_role;

-- Extend the shared quote, wallet, ledger and idempotent-receipt path. The
-- original machine and lamp branches and the admin-only HTTP route stay intact.
DO $$
DECLARE def text; edit record;
BEGIN
 FOR edit IN SELECT * FROM (VALUES
 ('public.rpc_kq_room_life_read(uuid,text)'::regprocedure,
  $old$ IF owned IS NULL THEN RAISE EXCEPTION 'room_life_machine_unavailable'; END IF;$old$,
  $new$ IF owned IS NULL THEN
   owned:=public.kq_irrigation_pump_asset(p_user_id,p_asset_id);
   IF owned IS NOT NULL THEN result:=public.kq_irrigation_pump_view(p_user_id,p_asset_id,public.kq_room_life_now()); END IF;
 END IF;
 IF owned IS NULL THEN RAISE EXCEPTION 'room_life_machine_unavailable'; END IF;$new$),
 ('public.kq_room_life_repair_action(uuid,text,integer,integer,uuid)'::regprocedure,
  $old$lamp boolean:=false;$old$,$new$lamp boolean:=false; pump boolean:=false;$new$),
 ('public.kq_room_life_repair_action(uuid,text,integer,integer,uuid)'::regprocedure,
  $old$ IF owned IS NULL THEN RAISE EXCEPTION 'room_life_machine_unavailable'; END IF;
 IF lamp THEN$old$,
  $new$ IF owned IS NULL THEN
   owned:=public.kq_irrigation_pump_asset(who,wanted);
   pump:=owned IS NOT NULL;
 END IF;
 IF owned IS NULL THEN RAISE EXCEPTION 'room_life_machine_unavailable'; END IF;
 IF pump THEN
   SELECT revision INTO rev FROM public.kq_irrigation_runtime_trial WHERE user_id=who AND meter_key='asset:'||wanted;
   rev:=coalesce(rev,0);
 ELSIF lamp THEN$new$),
 ('public.kq_room_life_repair_action(uuid,text,integer,integer,uuid)'::regprocedure,
  $old$ PERFORM public.kq_room_life_game_edge(who,tick);
 IF lamp THEN
   result:=public.kq_light_meter_reset(who,wanted,tick);
 ELSE
   result:=public.kq_room_life_reset(who,wanted,tick);
 END IF;$old$,
  $new$ IF pump THEN
   result:=public.kq_irrigation_pump_reset(who,wanted,tick);
 ELSE
   PERFORM public.kq_room_life_game_edge(who,tick);
   IF lamp THEN result:=public.kq_light_meter_reset(who,wanted,tick);
   ELSE result:=public.kq_room_life_reset(who,wanted,tick); END IF;
 END IF;$new$),
 ('public.kq_room_life_repair_action(uuid,text,integer,integer,uuid)'::regprocedure,
  $old$ PERFORM public.kq_room_life_game_edge(who,tick); -- same instant: rebuild coverage, no extra wear$old$,
  $new$ IF NOT pump THEN PERFORM public.kq_room_life_game_edge(who,tick); END IF; -- same instant: rebuild coverage, no extra wear$new$)
 ) edits(target,before_text,after_text) LOOP
  def:=pg_get_functiondef(edit.target);
  IF length(def)-length(replace(def,edit.before_text,''))<>length(edit.before_text)
   THEN RAISE EXCEPTION 'pump repair anchor changed: %',edit.target; END IF;
  EXECUTE replace(def,edit.before_text,edit.after_text);
 END LOOP;
END $$;

COMMIT;
