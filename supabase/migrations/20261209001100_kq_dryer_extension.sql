BEGIN;

CREATE FUNCTION public.kq_dryer_extension_bays(plan jsonb) RETURNS integer
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
BEGIN
 IF NOT (plan ? 'dryerBays') THEN RETURN 0; END IF;
 IF plan->'postHarvestLayout' IS DISTINCT FROM '1'::jsonb
  OR plan->'floor' IS DISTINCT FROM '{"columns":10,"rows":10}'::jsonb
  OR jsonb_typeof(plan->'dryerBays') IS DISTINCT FROM 'number'
  OR coalesce(plan->>'dryerBays','') !~ '^[1-5]$'
 THEN RAISE EXCEPTION 'warehouse_floor_invalid'; END IF;
 RETURN (plan->>'dryerBays')::integer;
END $$;

CREATE FUNCTION public.kq_dryer_room_volume(plan jsonb) RETURNS integer
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE WHEN plan ? 'floor' THEN 250+50*public.kq_dryer_extension_bays(plan) ELSE 2500 END
$$;

CREATE FUNCTION public.kq_dryer_extension_delta(old_plan jsonb,new_plan jsonb) RETURNS integer
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE delta integer:=public.kq_dryer_extension_bays(new_plan)-public.kq_dryer_extension_bays(old_plan);
BEGIN
 IF delta NOT BETWEEN 0 AND 1 THEN RAISE EXCEPTION 'warehouse_floor_changed'; END IF;
 RETURN delta;
END $$;

REVOKE ALL ON FUNCTION public.kq_dryer_extension_bays(jsonb),public.kq_dryer_room_volume(jsonb),public.kq_dryer_extension_delta(jsonb,jsonb)
 FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION pg_temp.kq_extension_patch(signature regprocedure, old_text text, new_text text) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE body text:=pg_get_functiondef(signature);
BEGIN
 IF length(body)-length(replace(body,old_text,''))<>length(old_text) THEN RAISE EXCEPTION 'kq_dryer_extension_anchor_changed: %: %',signature,old_text; END IF;
 EXECUTE replace(body,old_text,new_text);
END $$;

SELECT pg_temp.kq_extension_patch('public.kq_warehouse_validate_floor(jsonb)',
 $s$zones JSONB; zone JSONB; coordinate TEXT;$s$,
 $s$zones JSONB; zone JSONB; coordinate TEXT; n bigint;$s$);
SELECT pg_temp.kq_extension_patch('public.kq_warehouse_validate_floor(jsonb)',
 $s$FOR zone IN SELECT value FROM jsonb_array_elements(zones) LOOP$s$,
 $s$FOR zone,n IN SELECT value,ordinality FROM jsonb_array_elements(zones) WITH ORDINALITY LOOP$s$);
SELECT pg_temp.kq_extension_patch('public.kq_warehouse_validate_floor(jsonb)',
 $s$>columns_count
   OR (zone->>'y')$s$,
 $s$>columns_count+(CASE WHEN n>culture_count AND zone->>'kind'='drying' THEN 2*public.kq_dryer_extension_bays(p_state) ELSE 0 END)
   OR (zone->>'y')$s$);
SELECT pg_temp.kq_extension_patch('public.kq_warehouse_validate_floor(jsonb)',
 $s$LEAST(1000,columns_count*rows_count*(CASE WHEN detached THEN 3 ELSE 1 END))$s$,
 $s$LEAST(1000,columns_count*rows_count*(CASE WHEN detached THEN 3 ELSE 1 END)+20*public.kq_dryer_extension_bays(p_state))$s$);
SELECT pg_temp.kq_extension_patch('public.kq_warehouse_validate_floor(jsonb)',
 $s$jsonb_array_length(zones)>columns_count*rows_count*(CASE WHEN detached THEN 3 ELSE 1 END)$s$,
 $s$jsonb_array_length(zones)>columns_count*rows_count*(CASE WHEN detached THEN 3 ELSE 1 END)+20*public.kq_dryer_extension_bays(p_state)$s$);
SELECT pg_temp.kq_extension_patch('public.kq_warehouse_guard_floor()',
 $s$PERFORM public.kq_warehouse_validate_floor(NEW.state);$s$,
 $s$IF TG_OP='UPDATE' THEN
  PERFORM public.kq_dryer_extension_delta(OLD.state,NEW.state);
 ELSIF NEW.state ? 'dryerBays' THEN RAISE EXCEPTION 'warehouse_floor_changed';
 END IF;
 PERFORM public.kq_warehouse_validate_floor(NEW.state);$s$);
SELECT pg_temp.kq_extension_patch('public.kq_warehouse_validate_catalog_change(jsonb,jsonb,integer)',
 $s$IF p_cost IS DISTINCT FROM expected_cost$s$,
 $s$IF p_cost IS DISTINCT FROM expected_cost+240000*public.kq_dryer_extension_delta(p_previous,p_next)$s$);
SELECT pg_temp.kq_extension_patch('public.kq_freeze_drying_climate()',
 $s$CASE WHEN state ? 'floor' THEN 250 ELSE 2500 END$s$, $s$public.kq_dryer_room_volume(state)$s$);
SELECT pg_temp.kq_extension_patch('public.kq_freeze_campaign_drying()',
 $s$CASE WHEN layout ? 'floor' THEN 250 ELSE 2500 END$s$, $s$public.kq_dryer_room_volume(layout)$s$);

COMMIT;
