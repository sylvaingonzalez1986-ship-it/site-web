BEGIN;
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='20s';
DO $check$ BEGIN
 IF (SELECT md5(prosrc) FROM pg_proc WHERE oid='public.rpc_kq_ensure_equipment_profile(uuid)'::regprocedure) <> 'd35dc50b192a7753b5bbcf6540a0319d' THEN
  RAISE EXCEPTION 'kq_equipment_initializer_drift'; END IF;
END $check$;
CREATE OR REPLACE FUNCTION public.rpc_kq_ensure_equipment_profile(p_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
 IF pg_trigger_depth()=0 THEN PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::TEXT,0)); END IF;
 IF p_user_id IS NULL THEN RAISE EXCEPTION 'invalid_equipment_user'; END IF;
 INSERT INTO public.kq_equipment_wallets(user_id) VALUES(p_user_id) ON CONFLICT(user_id) DO NOTHING;
 INSERT INTO public.kq_player_equipment(user_id,tent_number,equipment_code,purchase_price_cents)
 SELECT p_user_id,n,code,0 FROM public.kq_equipment_wallets w CROSS JOIN LATERAL generate_series(1,w.production_units) n
 CROSS JOIN (VALUES('TENT-080-STARTER'),('LED-150-STARTER'),('AIR-STARTER')) starter(code)
 WHERE w.user_id=p_user_id
   AND NOT EXISTS (SELECT 1 FROM public.kq_warehouse_layouts layout WHERE layout.user_id=p_user_id)
 ON CONFLICT(user_id,tent_number,equipment_code) DO NOTHING;
 INSERT INTO public.kq_equipment_loadouts(user_id,tent_number,slot,equipment_code)
 SELECT p_user_id,n,slot,code FROM public.kq_equipment_wallets w CROSS JOIN LATERAL generate_series(1,w.production_units) n
 CROSS JOIN (VALUES('tent','TENT-080-STARTER'),('lighting','LED-150-STARTER'),('air','AIR-STARTER')) starter(slot,code)
 WHERE w.user_id=p_user_id
   AND NOT EXISTS (SELECT 1 FROM public.kq_warehouse_layouts layout WHERE layout.user_id=p_user_id)
 ON CONFLICT(user_id,tent_number,slot) DO NOTHING;
 PERFORM public.kq_migrate_building_services(p_user_id); RETURN jsonb_build_object('ready',true);
END $function$
;
DO $check$ BEGIN
 IF (SELECT proacl::text FROM pg_proc WHERE oid='public.rpc_kq_ensure_equipment_profile(uuid)'::regprocedure) IS DISTINCT FROM '{postgres=X/postgres,service_role=X/postgres}'
    OR NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgfoid='public.kq_warehouse_guard_legacy_equipment()'::regprocedure AND tgenabled IN ('O','A'))
 THEN RAISE EXCEPTION 'kq_equipment_boundary_changed'; END IF;
END $check$;
COMMIT;
