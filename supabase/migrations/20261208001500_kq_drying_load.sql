BEGIN;

-- Virtual balance, not physical thresholds. Existing frozen v1 batches retain their
-- deadlines. When the commercial mass is not yet resolved, use the reservation
-- expressed in dry-equivalent grams, not wet weight or the whole farm's forecast.
CREATE FUNCTION public.kq_drying_load_projection(settings jsonb, grams integer, capacity integer, volume integer)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE result jsonb:=public.kq_drying_climate_projection(settings);
  minutes integer; quality integer; watts integer; fan boolean; dehu boolean; heat boolean;
  light boolean; crowded boolean; vapor boolean;
BEGIN
 IF result IS NULL OR grams IS NULL OR capacity IS NULL OR volume IS NULL
  OR grams NOT BETWEEN 1 AND 10000000 OR capacity NOT BETWEEN 1 AND 10000000 OR volume NOT BETWEEN 1 AND 2500
 THEN RETURN result; END IF;
 minutes:=(result->>'baseMinutes')::integer; quality:=(result->>'qualityDeltaCenti')::integer;
 fan:=(settings->>'airflow')::boolean; dehu:=(settings->>'dehumidify')::boolean; heat:=(settings->>'heat')::boolean;
 watts:=heat::integer*450+dehu::integer*200+fan::integer*45;
 light:=grams*4<=capacity AND grams<=volume*4; crowded:=grams*4>=capacity*3; vapor:=grams>=volume*6;
 IF light AND fan AND NOT heat AND NOT dehu THEN quality:=quality+15; END IF;
 IF light AND dehu THEN quality:=quality-20; END IF;
 IF crowded THEN minutes:=minutes+(CASE WHEN fan THEN 30 ELSE 90 END); quality:=quality-(CASE WHEN fan THEN 5 ELSE 20 END); END IF;
 IF (crowded OR vapor) AND NOT dehu THEN minutes:=minutes+60; quality:=quality-25; END IF;
 IF volume>350 THEN minutes:=minutes+(CASE WHEN fan THEN 30 ELSE 90 END); quality:=quality-(CASE WHEN fan THEN 5 ELSE 15 END); END IF;
 RETURN result||jsonb_build_object('version',2,'baseMinutes',minutes,'qualityDeltaCenti',quality,
   'wattHours',round(watts*minutes/60.0)::integer,
   'load',jsonb_build_object('estimatedDryGrams',grams,'capacityGrams',capacity,'roomM3',volume));
END $$;

DO $migration$
DECLARE body text; anchor text;
BEGIN
 body:=pg_get_functiondef('public.kq_freeze_drying_climate()'::regprocedure);
 anchor:=$s$SELECT public.kq_drying_climate_projection(state->'dryingClimate') INTO projection$s$;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_drying_load_anchor_changed'; END IF;
 EXECUTE replace(body,anchor,$s$SELECT public.kq_drying_load_projection(state->'dryingClimate',
   round((NEW.state#>>'{warehouse,estimatedHarvestGrams}')::numeric)::integer,
   round(public.kq_warehouse_drying_capacity_grams(state))::integer,
   CASE WHEN state ? 'floor' THEN 250 ELSE 2500 END) INTO projection$s$);
END
$migration$;

REVOKE ALL ON FUNCTION public.kq_drying_load_projection(jsonb,integer,integer,integer) FROM PUBLIC,anon,authenticated,service_role;

COMMIT;
