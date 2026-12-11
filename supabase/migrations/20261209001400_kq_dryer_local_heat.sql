BEGIN;
SET LOCAL lock_timeout='5s';

-- Fictional grid heat coverage. Keep the two radii, grid bounds and full-room legacy behaviour in parity with kq-dryer-heat.ts.
CREATE FUNCTION public.kq_dryer_heat_coverage(layout jsonb)
RETURNS integer LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 WITH bounds AS (
  SELECT CASE WHEN layout ? 'floor' THEN 10+2*public.kq_dryer_extension_bays(layout) ELSE 40 END AS cols,
    CASE WHEN layout ? 'floor' THEN 10 ELSE 25 END AS rows
 ), zones AS (
  SELECT z->>'deviceCode' AS code,(z->>'x')::int AS x,(z->>'y')::int AS y,
   (z->>'width')::int AS w,(z->>'height')::int AS h
  FROM jsonb_array_elements(coalesce(layout->'serviceZones','[]')) z WHERE z->>'kind'='drying'
 ), heaters AS (
  SELECT x,y,CASE code WHEN 'KQ-DRY-HEAT-TUBE' THEN 2 ELSE 3 END AS radius
  FROM zones WHERE code IN ('KQ-DRY-HEAT-TUBE','KQ-DRY-HEAT-BLOWER')
 ), supports AS (
  SELECT gx AS x,gy AS y FROM zones CROSS JOIN bounds
   CROSS JOIN LATERAL generate_series(greatest(0,x),least(cols-1,x+w-1)) gx
   CROSS JOIN LATERAL generate_series(greatest(0,y),least(rows-1,y+h-1)) gy
  WHERE code IN ('SJ-DRYIT90','SIM-DRYING-02','SIM-DRYING-03') AND x IS NOT NULL AND y IS NOT NULL
 )
 SELECT coalesce((1000*count(*) FILTER(WHERE EXISTS(SELECT 1 FROM heaters h WHERE abs(h.x-s.x)+abs(h.y-s.y)<=h.radius))
  /nullif(count(*),0))::int,0) FROM supports s;
$$;

CREATE OR REPLACE FUNCTION public.kq_drying_room_projection(layout jsonb, grams integer, capacity integer, volume integer)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE settings jsonb:=layout->'dryingClimate'; devices jsonb; result jsonb; delta int; minutes int;
 has_extractor boolean; relief integer:=0; target integer; steps integer:=0; coverage integer; active_settings jsonb;
BEGIN
 IF public.kq_drying_climate_projection(settings-'exhaust'-'temperatureC') IS NULL
  OR (settings ? 'exhaust' AND jsonb_typeof(settings->'exhaust') IS DISTINCT FROM 'boolean') THEN RETURN NULL; END IF;
 IF settings ? 'temperatureC' THEN
  IF jsonb_typeof(settings->'temperatureC') IS DISTINCT FROM 'number'
    OR coalesce(settings->>'temperatureC','') !~ '^(18|19|2[0-6])$' THEN RETURN NULL; END IF;
  target:=(settings->>'temperatureC')::integer;
 END IF;
 IF layout->'dryingApplianceLayout' IS DISTINCT FROM '1'::jsonb THEN
  IF target IS NULL THEN RETURN public.kq_drying_load_projection(settings-'exhaust',grams,capacity,volume); END IF;
  settings:=settings-'temperatureC'-'exhaust';
 ELSE
  devices:=public.kq_dryer_installed(layout);
  has_extractor:=EXISTS(SELECT 1 FROM jsonb_array_elements_text(devices) c WHERE public.kq_dryer_appliance(c)->>'control'='exhaust');
  SELECT jsonb_object_agg(f, coalesce(settings->f='true'::jsonb,false) AND EXISTS(
   SELECT 1 FROM jsonb_array_elements_text(devices) c WHERE public.kq_dryer_appliance(c)->>'control'=f))
  INTO settings FROM unnest(CASE WHEN has_extractor THEN ARRAY['heat','dehumidify','airflow','exhaust'] ELSE ARRAY['heat','dehumidify','airflow'] END) f;
 END IF;
 steps:=CASE WHEN target IS NOT NULL AND settings->'heat'='true'::jsonb THEN target-18 ELSE 0 END;
 active_settings:=CASE WHEN target IS NOT NULL AND steps=0 THEN settings||'{"heat":false}'::jsonb ELSE settings END;
 result:=public.kq_drying_load_projection(
  CASE WHEN target IS NOT NULL THEN (settings-'exhaust')||'{"heat":false}'::jsonb ELSE settings-'exhaust' END,grams,capacity,volume);
 IF result->'version' IS DISTINCT FROM '2'::jsonb THEN RETURN NULL; END IF;

 -- Pressure of moist air and circulation around supports are distinct. An
 -- extractor cannot cancel the crowding penalty and cannot stack the same
 -- benefit with an active dehumidifier. Weather is not inferred here.
 IF settings->'exhaust'='true'::jsonb AND settings->'dehumidify'='false'::jsonb
  AND (grams*4>=capacity*3 OR grams>=volume*6) THEN
  SELECT least(45,(public.kq_dryer_appliance(c)->>'nominalAirflowM3h')::integer*30/volume)
  INTO relief FROM jsonb_array_elements_text(devices) c WHERE public.kq_dryer_appliance(c)->>'control'='exhaust';
 END IF;
 SELECT coalesce(sum((a->>'effectMinutes')::int),0),coalesce(sum((a->>'qualityCenti')::int),0)
 INTO minutes,delta FROM jsonb_array_elements_text(devices) c
 CROSS JOIN LATERAL public.kq_dryer_appliance(c) a WHERE settings->(a->>'control')='true'::jsonb AND (target IS NULL OR a->>'control'<>'heat');
 minutes:=minutes+(result->>'baseMinutes')::int-relief;
 IF target IS NOT NULL THEN
  IF steps>0 AND layout->'postHarvestLayout'='1'::jsonb AND layout->'dryingApplianceLayout'='1'::jsonb THEN
   coverage:=public.kq_dryer_heat_coverage(layout);
  END IF;
  minutes:=16*240+(minutes-360)*4-steps*240*coalesce(coverage,1000)/1000;
  RETURN result||active_settings||jsonb_build_object('version',5,'temperatureC',target,'heatAromaLoss',steps*2*coalesce(coverage,1000)/1000,
   'baseMinutes',minutes,'qualityDeltaCenti',(result->>'qualityDeltaCenti')::int+delta,
   'wattHours',round(public.kq_dryer_active_watts(layout,active_settings)*minutes/60.0)::int)
   ||CASE WHEN coverage IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('heatCoveragePermille',coverage) END
   ||CASE WHEN devices IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('appliances',devices) END;
 END IF;
 RETURN result||settings||jsonb_build_object('version',CASE WHEN has_extractor THEN 4 ELSE 3 END,'appliances',devices,
  'baseMinutes',minutes,'qualityDeltaCenti',(result->>'qualityDeltaCenti')::int+delta+relief/3,
  'wattHours',round(public.kq_dryer_active_watts(layout,settings)*minutes/60.0)::int);
END $$;

REVOKE ALL ON FUNCTION public.kq_dryer_heat_coverage(jsonb) FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
