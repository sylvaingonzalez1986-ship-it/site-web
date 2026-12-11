BEGIN;

-- No data rewrite. Post identifiers, inventory, receipts, capacity aggregates
-- and old lot snapshots are unchanged. Only versioned coordinate semantics differ.
CREATE OR REPLACE FUNCTION public.kq_warehouse_validate_floor(p_state JSONB) RETURNS VOID
LANGUAGE plpgsql IMMUTABLE SET search_path=public AS $$
DECLARE columns_count INTEGER:=40; rows_count INTEGER:=25; zones JSONB; zone JSONB; coordinate TEXT;
        detached BOOLEAN; culture_count INTEGER;
BEGIN
 IF p_state IS NULL OR jsonb_typeof(p_state) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'warehouse_floor_invalid'; END IF;
 IF p_state ? 'floor' THEN
  IF p_state->'floor' IS DISTINCT FROM '{"columns":10,"rows":10}'::JSONB THEN RAISE EXCEPTION 'warehouse_floor_invalid'; END IF;
  columns_count:=10; rows_count:=10;
 END IF;
 detached:=COALESCE(p_state->'postHarvestLayout'='1'::JSONB,false);
 IF jsonb_typeof(p_state->'zones') IS DISTINCT FROM 'array'
  OR (p_state ? 'serviceZones' AND jsonb_typeof(p_state->'serviceZones') IS DISTINCT FROM 'array')
  OR (p_state ? 'postHarvestLayout' AND (NOT detached OR NOT (p_state ? 'serviceZones')))
  OR jsonb_typeof(p_state->'preparedAreaM2') IS DISTINCT FROM 'number'
  OR COALESCE(p_state->>'preparedAreaM2','') !~ '^(0|[1-9][0-9]*)$'
  THEN RAISE EXCEPTION 'warehouse_floor_invalid'; END IF;
 IF (p_state->>'preparedAreaM2')::NUMERIC>LEAST(1000,columns_count*rows_count*(CASE WHEN detached THEN 3 ELSE 1 END))
  THEN RAISE EXCEPTION 'warehouse_floor_invalid'; END IF;
 culture_count:=jsonb_array_length(p_state->'zones');
 zones:=(p_state->'zones')||COALESCE(p_state->'serviceZones','[]'::JSONB);
 IF jsonb_array_length(zones)>columns_count*rows_count*(CASE WHEN detached THEN 3 ELSE 1 END)
   OR culture_count>columns_count*rows_count THEN RAISE EXCEPTION 'warehouse_floor_invalid'; END IF;
 FOR zone IN SELECT value FROM jsonb_array_elements(zones) LOOP
  FOREACH coordinate IN ARRAY ARRAY['x','y','width','height'] LOOP
   IF jsonb_typeof(zone->coordinate) IS DISTINCT FROM 'number' OR COALESCE(zone->>coordinate,'') !~ '^(0|[1-9][0-9]*)$'
    THEN RAISE EXCEPTION 'warehouse_floor_invalid'; END IF;
  END LOOP;
  IF (zone->>'width')::NUMERIC<1 OR (zone->>'height')::NUMERIC<1
   OR (zone->>'x')::NUMERIC+(zone->>'width')::NUMERIC>columns_count
   OR (zone->>'y')::NUMERIC+(zone->>'height')::NUMERIC>rows_count
   OR jsonb_typeof(zone->'id') IS DISTINCT FROM 'string' OR length(zone->>'id') NOT BETWEEN 1 AND 80
   THEN RAISE EXCEPTION 'warehouse_floor_invalid'; END IF;
 END LOOP;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(zones) WITH ORDINALITY a(z,n)
   WHERE a.n>culture_count AND COALESCE(a.z->>'kind','') NOT IN ('drying','storage'))
  OR EXISTS(SELECT 1 FROM jsonb_array_elements(zones) z GROUP BY z->>'id' HAVING count(*)>1)
  OR EXISTS(SELECT 1 FROM jsonb_array_elements(zones) WITH ORDINALITY a(z,n),jsonb_array_elements(zones) WITH ORDINALITY b(z,n)
   WHERE a.n<b.n
    AND (NOT detached OR CASE WHEN a.n<=culture_count THEN 'culture' ELSE a.z->>'kind' END =
                         CASE WHEN b.n<=culture_count THEN 'culture' ELSE b.z->>'kind' END)
    AND (a.z->>'x')::INTEGER<(b.z->>'x')::INTEGER+(b.z->>'width')::INTEGER
    AND (a.z->>'x')::INTEGER+(a.z->>'width')::INTEGER>(b.z->>'x')::INTEGER
    AND (a.z->>'y')::INTEGER<(b.z->>'y')::INTEGER+(b.z->>'height')::INTEGER
    AND (a.z->>'y')::INTEGER+(a.z->>'height')::INTEGER>(b.z->>'y')::INTEGER)
  THEN RAISE EXCEPTION 'warehouse_floor_invalid'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.kq_warehouse_validate_floor(JSONB) FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.kq_warehouse_guard_floor() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_OP='UPDATE' AND (
   ((OLD.state ? 'floor' OR OLD.state ? 'postHarvestLayout') AND NEW.state->'floor' IS DISTINCT FROM OLD.state->'floor')
   OR (OLD.state ? 'postHarvestLayout' AND NEW.state->'postHarvestLayout' IS DISTINCT FROM OLD.state->'postHarvestLayout'))
 THEN RAISE EXCEPTION 'warehouse_floor_changed'; END IF;
 PERFORM public.kq_warehouse_validate_floor(NEW.state);
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.kq_warehouse_guard_floor() FROM PUBLIC,anon,authenticated,service_role;

-- Replace geometry predicates only. All existing catalogue, balance, reservation,
-- aging and capacity checks in these deployed definitions remain in force.
DO $migration$
DECLARE body TEXT; anchor TEXT; func REGPROCEDURE; next_condition TEXT;
BEGIN
 func:='public.kq_warehouse_validate_service_change(uuid,jsonb,jsonb)'::REGPROCEDURE;
 body:=pg_get_functiondef(func);
 anchor:=$s$WHERE a.n<b.n AND (a.z->>'x')$s$;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_detached_service_anchor_changed'; END IF;
 next_condition:=$s$WHERE a.n<b.n
    AND (p_next->'postHarvestLayout' IS DISTINCT FROM '1'::jsonb OR
      CASE WHEN a.n<=jsonb_array_length(p_next->'zones') THEN 'culture' ELSE a.z->>'kind' END =
      CASE WHEN b.n<=jsonb_array_length(p_next->'zones') THEN 'culture' ELSE b.z->>'kind' END)
    AND (a.z->>'x')$s$;
 EXECUTE replace(body,anchor,next_condition);

 FOREACH func IN ARRAY ARRAY['public.kq_warehouse_station_service(jsonb)'::REGPROCEDURE,
                             'public.kq_warehouse_preparation_station_coverage(jsonb)'::REGPROCEDURE] LOOP
  body:=pg_get_functiondef(func);
  anchor:=$s$(sx BETWEEN (z->>'x')::int$s$;
  IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_detached_station_anchor_changed'; END IF;
  EXECUTE replace(body,anchor,$s$((plan->'postHarvestLayout' IS DISTINCT FROM '1'::jsonb OR NOT (z ? 'kind'))
      AND sx BETWEEN (z->>'x')::int$s$);
 END LOOP;

 func:='public.kq_warehouse_check_handling_placements()'::REGPROCEDURE;
 body:=pg_get_functiondef(func);
 anchor:=$s$WHERE sx BETWEEN (z->>'x')::integer$s$;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_detached_handling_anchor_changed'; END IF;
 EXECUTE replace(body,anchor,$s$WHERE (plan->'postHarvestLayout' IS DISTINCT FROM '1'::jsonb OR NOT (z ? 'kind'))
       AND sx BETWEEN (z->>'x')::integer$s$);

 func:='public.kq_tco_position_free(jsonb,integer,integer)'::REGPROCEDURE;
 body:=pg_get_functiondef(func);
 anchor:=$s$coalesce(p_plan->'zones','[]'::jsonb)||coalesce(p_plan->'serviceZones','[]'::jsonb)$s$;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_detached_tco_anchor_changed'; END IF;
 EXECUTE replace(body,anchor,$s$coalesce(p_plan->'zones','[]'::jsonb)||
   CASE WHEN p_plan->'postHarvestLayout'='1'::jsonb THEN '[]'::jsonb ELSE coalesce(p_plan->'serviceZones','[]'::jsonb) END$s$);
 func:='public.rpc_kq_warehouse_initialize_onboarding(uuid,jsonb,jsonb)'::REGPROCEDURE;
 body:=pg_get_functiondef(func);
 anchor:=$s$RETURN public.rpc_kq_warehouse_initialize(p_user_id,p_empty_state);$s$;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_detached_onboarding_anchor_changed'; END IF;
 EXECUTE replace(body,anchor,$s$RETURN public.rpc_kq_warehouse_initialize(p_user_id,p_empty_state||'{"postHarvestLayout":1}'::jsonb);$s$);
END
$migration$;

COMMIT;
