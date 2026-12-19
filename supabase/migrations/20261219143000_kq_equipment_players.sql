BEGIN;
SET LOCAL lock_timeout='4s';
-- Register new warehouses before their AFTER INSERT equipment triggers run.
CREATE FUNCTION public.kq_equipment_join_warehouse() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 INSERT INTO public.kq_room_life_preview_accounts(user_id) VALUES(NEW.user_id)
 ON CONFLICT DO NOTHING;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.kq_equipment_join_warehouse() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER kq_a_equipment_join_warehouse AFTER INSERT ON public.kq_warehouse_layouts
 FOR EACH ROW EXECUTE FUNCTION public.kq_equipment_join_warehouse();

-- Start measurement at rollout for existing warehouses. Keep prior meters,
-- historic condition, layouts, active runs and wallet entries intact.
DO $$
DECLARE w record; tick timestamptz;
BEGIN
 FOR w IN SELECT user_id,state FROM public.kq_warehouse_layouts ORDER BY user_id LOOP
  INSERT INTO public.kq_room_life_preview_accounts(user_id) VALUES(w.user_id)
  ON CONFLICT DO NOTHING;
  IF FOUND THEN
   tick:=public.kq_room_life_now();
   PERFORM public.kq_room_life_game_edge(w.user_id,tick);
   PERFORM public.kq_light_meter_edge(w.user_id,tick);
   PERFORM public.kq_postharvest_sync_config(w.user_id,w.state,tick);
  END IF;
 END LOOP;
END $$;
COMMIT;
