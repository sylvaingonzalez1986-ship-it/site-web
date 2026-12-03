BEGIN;

-- A planted lot uses the warehouse projection saved in kq_runs.state.
-- Keep its location, dimensions, activation and Buddie fixed independently
-- of the equipment the player prepares for the next launch.
CREATE OR REPLACE FUNCTION public.kq_warehouse_validate_busy_zones(p_user uuid,p_previous jsonb,p_next jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE run record; zone jsonb;
BEGIN
 IF EXISTS(SELECT 1 FROM public.kq_runs WHERE user_id=p_user AND status='active' AND warehouse_zone_id IS NULL)
  THEN RAISE EXCEPTION 'warehouse_active_run'; END IF;
 FOR run IN SELECT warehouse_zone_id FROM public.kq_runs WHERE user_id=p_user AND status='active' LOOP
  IF (SELECT z-'lightingCode'-'airCode'-'optionCodes' FROM jsonb_array_elements(p_previous->'zones') z WHERE z->>'id'=run.warehouse_zone_id)
   IS DISTINCT FROM (SELECT z-'lightingCode'-'airCode'-'optionCodes' FROM jsonb_array_elements(p_next->'zones') z WHERE z->>'id'=run.warehouse_zone_id)
  THEN RAISE EXCEPTION 'warehouse_zone_busy'; END IF;
 END LOOP;
 FOR zone IN SELECT z FROM jsonb_array_elements(p_next->'zones') z WHERE z ? 'buddieCode' LOOP
  IF jsonb_typeof(zone->'buddieCode') IS DISTINCT FROM 'string' OR NOT EXISTS(
   SELECT 1 FROM public.lottery_card_instances i JOIN public.lottery_card_definitions d ON d.id=i.card_definition_id
   WHERE i.user_id=p_user AND d.code=zone->>'buddieCode' AND d.code ~ '^HH2026-[0-9]{3}$')
  THEN RAISE EXCEPTION 'kq_buddie_not_owned'; END IF;
 END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.kq_warehouse_check_air_service() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NEW.state ? 'airPlacements' THEN
  IF NEW.state->'airService' IS DISTINCT FROM public.kq_warehouse_air_service(NEW.state)
  THEN RAISE EXCEPTION 'warehouse_layout_changed'; END IF;
 ELSIF NEW.state ? 'airService' OR TG_OP='UPDATE' AND OLD.state ? 'airPlacements' THEN
  RAISE EXCEPTION 'warehouse_layout_changed';
 END IF;
 IF TG_OP='UPDATE' AND OLD.state->'airService' IS DISTINCT FROM NEW.state->'airService'
  AND EXISTS(SELECT 1 FROM public.kq_runs r WHERE r.user_id=OLD.user_id AND r.status='active' AND r.warehouse_zone_id IS NULL)
 THEN RAISE EXCEPTION 'warehouse_zone_in_use'; END IF;
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.kq_warehouse_check_stations() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NEW.state ? 'stationPlacements' THEN
  IF NEW.state->'stationService' IS DISTINCT FROM public.kq_warehouse_station_service(NEW.state)
  THEN RAISE EXCEPTION 'warehouse_layout_changed'; END IF;
 ELSIF NEW.state ? 'stationService' OR TG_OP='UPDATE' AND OLD.state ? 'stationPlacements' THEN
  RAISE EXCEPTION 'warehouse_layout_changed';
 END IF;
 IF TG_OP='UPDATE' AND OLD.state->'stationService' IS DISTINCT FROM NEW.state->'stationService'
  AND EXISTS(SELECT 1 FROM public.kq_runs r WHERE r.user_id=OLD.user_id AND r.status='active' AND r.warehouse_zone_id IS NULL)
 THEN RAISE EXCEPTION 'warehouse_zone_in_use'; END IF;
 RETURN NEW;
END $$;

-- Keep the physical asset lot until all crops using it have finished. Moving
-- a whole lot to reserve does not erase the wear owed by a planted crop.
-- In particular, even a separate sale or split cannot evade that wear.
CREATE FUNCTION public.kq_warehouse_keep_in_use_equipment() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.culture_assets IS NOT DISTINCT FROM OLD.culture_assets THEN RETURN NEW; END IF;
 IF EXISTS (
  SELECT 1 FROM public.kq_runs r
  CROSS JOIN LATERAL jsonb_array_elements(r.state#>'{warehouse,cultureEquipment,assets}') AS f(asset)
  LEFT JOIN jsonb_array_elements(NEW.culture_assets) AS n(asset) ON n.asset->>'id'=f.asset->>'id'
  WHERE r.user_id=OLD.user_id AND r.status='active'
   AND r.state#>>'{warehouse,wearVersion}'='1'
   AND f.asset->>'zoneId'=r.warehouse_zone_id
   AND (n.asset-'zoneId'-'wearPercent') IS DISTINCT FROM (f.asset-'zoneId'-'wearPercent')
 ) THEN RAISE EXCEPTION 'warehouse_equipment_in_cycle'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_warehouse_keep_in_use_equipment BEFORE UPDATE OF culture_assets ON public.kq_warehouse_layouts
 FOR EACH ROW EXECUTE FUNCTION public.kq_warehouse_keep_in_use_equipment();

-- Remove the old blanket assignment lock, not the transaction, replay,
-- ownership, budget or condition checks of the wrapped save RPC.
DO $$
DECLARE def text; anchor text;
BEGIN
 def:=pg_get_functiondef('public.kq_work_inner_warehouse_save_condition(uuid,uuid,jsonb,integer,jsonb,jsonb,integer,jsonb,jsonb)'::regprocedure);
 anchor:=$lock$ FOR active_zone IN SELECT warehouse_zone_id FROM public.kq_runs WHERE user_id=p_user_id AND status::TEXT='active' LOOP
  IF (SELECT COALESCE(jsonb_agg(a ORDER BY a->>'id'),'[]') FROM jsonb_array_elements(p_previous_assets) a WHERE a->>'zoneId'=active_zone)
    IS DISTINCT FROM (SELECT COALESCE(jsonb_agg(a ORDER BY a->>'id'),'[]') FROM jsonb_array_elements(p_next_assets) a WHERE a->>'zoneId'=active_zone)
  THEN RAISE EXCEPTION 'warehouse_zone_busy'; END IF;
 END LOOP;$lock$;
 IF strpos(def,anchor)=0 THEN RAISE EXCEPTION 'warehouse_active_equipment_guard_changed'; END IF;
 EXECUTE replace(replace(def,anchor,''),' active_zone TEXT;','');

 def:=pg_get_functiondef('public.kq_warehouse_wear_on_completion()'::regprocedure);
 anchor:='IF frozen IS DISTINCT FROM current_asset THEN';
 IF strpos(def,anchor)=0 OR strpos(def,$before$frozen->'wearPercent'$before$)=0
  OR strpos(def,' loss INTEGER;')=0
  OR strpos(def,$apply$current_asset:=jsonb_set(current_asset,'{wearPercent}',$apply$)=0
 THEN RAISE EXCEPTION 'warehouse_active_equipment_wear_changed'; END IF;
 def:=replace(def,anchor,$change$IF (frozen-'zoneId'-'wearPercent') IS DISTINCT FROM (current_asset-'zoneId'-'wearPercent') THEN$change$);
 -- Record actual wear before applying the cap, not the launch estimate.
 def:=replace(def,$before$frozen->'wearPercent'$before$,'wear_before');
 def:=replace(def,' loss INTEGER;', ' loss INTEGER; wear_before jsonb;');
 EXECUTE replace(def,$apply$current_asset:=jsonb_set(current_asset,'{wearPercent}',$apply$,$apply$wear_before:=current_asset->'wearPercent';
   current_asset:=jsonb_set(current_asset,'{wearPercent}',$apply$);
END $$;

REVOKE ALL ON FUNCTION public.kq_warehouse_validate_busy_zones(uuid,jsonb,jsonb),
 public.kq_warehouse_check_air_service(), public.kq_warehouse_check_stations(),
 public.kq_warehouse_keep_in_use_equipment(), public.kq_warehouse_wear_on_completion(),
 public.kq_work_inner_warehouse_save_condition(uuid,uuid,jsonb,integer,jsonb,jsonb,integer,jsonb,jsonb)
 FROM PUBLIC,anon,authenticated,service_role;

COMMIT;
