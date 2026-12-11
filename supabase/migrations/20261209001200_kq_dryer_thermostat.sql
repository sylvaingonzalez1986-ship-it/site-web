BEGIN;
SET LOCAL lock_timeout='5s';

-- Version 5: fictional thermostat, real game clock; old snapshots are untouched.
CREATE OR REPLACE FUNCTION public.kq_warehouse_validate_drying_climate() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE settings jsonb:=NEW.state->'dryingClimate';
BEGIN
 IF NEW.state ? 'dryingClimate' AND (NEW.state->'postHarvestLayout' IS DISTINCT FROM '1'::jsonb
  OR public.kq_drying_climate_projection(settings-'exhaust'-'temperatureC') IS NULL
  OR (settings ? 'exhaust' AND jsonb_typeof(settings->'exhaust') IS DISTINCT FROM 'boolean')
  OR (settings ? 'temperatureC' AND (jsonb_typeof(settings->'temperatureC') IS DISTINCT FROM 'number'
      OR coalesce(settings->>'temperatureC','') !~ '^(18|19|2[0-6])$'))
  OR NOT EXISTS(SELECT FROM jsonb_array_elements(coalesce(NEW.state->'serviceZones','[]'::jsonb)) z WHERE z->>'kind'='drying'))
 THEN RAISE EXCEPTION 'warehouse_drying_climate_invalid'; END IF;
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.kq_drying_room_projection(layout jsonb, grams integer, capacity integer, volume integer)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE settings jsonb:=layout->'dryingClimate'; devices jsonb; result jsonb; delta int; minutes int;
 has_extractor boolean; relief integer:=0; target integer; steps integer:=0; active_settings jsonb;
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
  minutes:=16*240+(minutes-360)*4-steps*240;
  RETURN result||active_settings||jsonb_build_object('version',5,'temperatureC',target,'heatAromaLoss',steps*2,
   'baseMinutes',minutes,'qualityDeltaCenti',(result->>'qualityDeltaCenti')::int+delta,
   'wattHours',round(public.kq_dryer_active_watts(layout,active_settings)*minutes/60.0)::int)
   ||CASE WHEN devices IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('appliances',devices) END;
 END IF;
 RETURN result||settings||jsonb_build_object('version',CASE WHEN has_extractor THEN 4 ELSE 3 END,'appliances',devices,
  'baseMinutes',minutes,'qualityDeltaCenti',(result->>'qualityDeltaCenti')::int+delta+relief/3,
  'wattHours',round(public.kq_dryer_active_watts(layout,settings)*minutes/60.0)::int);
END $$;

DO $$
DECLARE fn regprocedure; body text;
BEGIN
 FOREACH fn IN ARRAY ARRAY['public.kq_freeze_campaign_drying()'::regprocedure,'public.kq_freeze_drying_method()'::regprocedure] LOOP
  body:=pg_get_functiondef(fn);
  IF position('NOT IN (2,3,4)' in body)=0 THEN RAISE EXCEPTION 'kq_dryer_version_anchor_changed: %',fn; END IF;
  EXECUTE replace(body,'NOT IN (2,3,4)','NOT IN (2,3,4,5)');
 END LOOP;
 fn:='public.kq_freeze_drying_method()'::regprocedure;
 body:=pg_get_functiondef(fn);
 IF position($q$+CASE WHEN (climate->>'heat')::boolean THEN 5 ELSE 0 END$q$ in body)=0 THEN
  RAISE EXCEPTION 'kq_dryer_aroma_anchor_changed';
 END IF;
 -- The thermostat replaces the fixed legacy heating penalty; keep the two support effects.
 EXECUTE replace(body,$q$+CASE WHEN (climate->>'heat')::boolean THEN 5 ELSE 0 END$q$,
  $q$+coalesce((climate->>'heatAromaLoss')::int,CASE WHEN (climate->>'heat')::boolean THEN 5 ELSE 0 END)$q$);
 EXECUTE replace(pg_get_functiondef(fn),$q$'aromaLoss',loss$q$,$q$'aromaLoss',least(20,loss)$q$);
END $$;

CREATE OR REPLACE FUNCTION public.kq_drying_transfer_ready_at(p_state jsonb) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE
  WHEN jsonb_typeof($1->'campaign')='object' AND $1#>'{campaignDrying,climate,version}' IN ('2'::jsonb,'3'::jsonb,'4'::jsonb,'5'::jsonb)
   THEN $1#>>'{campaignDrying,readyAt}'
  WHEN jsonb_typeof($1->'campaign') IS DISTINCT FROM 'object' AND $1#>'{cultureCycle,dryingClimate,version}' IN ('2'::jsonb,'3'::jsonb,'4'::jsonb,'5'::jsonb)
   THEN $1#>>'{cultureCycle,dryingReadyAt}'
 END
$$;

REVOKE ALL ON FUNCTION public.kq_dryer_appliance(text),public.kq_warehouse_validate_drying_climate(),
 public.kq_drying_room_projection(jsonb,integer,integer,integer),public.kq_drying_transfer_ready_at(jsonb)
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
