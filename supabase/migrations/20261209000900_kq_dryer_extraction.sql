BEGIN;
SET LOCAL lock_timeout='5s';

-- Factory identification and nominal characteristics; balance is for the game.
CREATE OR REPLACE FUNCTION public.kq_dryer_appliance(p_code text) RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT item FROM jsonb_array_elements($kq$[{"code":"KQ-DRY-FAN","control":"airflow","name":"Ventilateur oscillant Clivex","priceCents":3990,"watts":20,"effectMinutes":0,"qualityCenti":0,"art":"fan","description":"Brasse l’air dans la pièce. Ne retire pas l’humidité.","url":"https://www.growled.fr/ventilateurs/5390-ventilateur-clip-oscillante-clivex-23cm-20w.html"},{"code":"KQ-DRY-DEHU","control":"dehumidify","name":"Déshumidificateur Pure Factory DH-202B","priceCents":21900,"watts":250,"effectMinutes":0,"qualityCenti":0,"art":"dehumidifier","description":"Retire l’humidité de l’air. Utile surtout quand la charge est forte.","url":"https://www.thepurefactory.com/fr/culture-marijuana/controle-climat-cannabis/humidite-controle-climat-cannabis/deshumidificateur-industriel-dh-202b-pure-factory/"},{"code":"KQ-DRY-HEAT-TUBE","control":"heat","name":"Chauffage tubulaire ECOHEAT","priceCents":4490,"watts":45,"effectMinutes":30,"qualityCenti":15,"art":"heater","description":"Chauffe moins vite que le soufflant, mais consomme moins et limite les pertes simulées.","url":"https://www.growled.fr/chauffage-tubulaire/522-chauffage-45w-ecoheat-greenhouse-5034517154265.html"},{"code":"KQ-DRY-HEAT-BLOWER","control":"heat","name":"Chauffage soufflant à thermostat","priceCents":6490,"watts":2000,"effectMinutes":-30,"qualityCenti":-10,"art":"heater","description":"Accélère le cycle, au prix d’une consommation et de pertes simulées plus fortes.","url":"https://www.growled.fr/chauffage-soufflant/2199-chauffage-soufflant-2000w-avec-thermostat-5034517154258.html"},{"code":"KQ-DRY-EXTRACT","control":"exhaust","name":"Extracteur Prima Klima PK125-TC","priceCents":16069,"watts":60,"effectMinutes":0,"qualityCenti":0,"art":"extractor","description":"Renouvelle l’air de la pièce. Soulage surtout une grosse charge sans déshumidificateur ; ne brasse pas l’air autour des claies.","url":"https://primaklima.com/shop/ventilation/ac-ventilators/pk125-tc/","nominalAirflowM3h":400}]$kq$::jsonb) item WHERE item->>'code'=p_code;
$$;

CREATE OR REPLACE FUNCTION public.kq_warehouse_validate_drying_climate() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE settings jsonb:=NEW.state->'dryingClimate';
BEGIN
 IF NEW.state ? 'dryingClimate' AND (NEW.state->'postHarvestLayout' IS DISTINCT FROM '1'::jsonb
  OR public.kq_drying_climate_projection(settings-'exhaust') IS NULL
  OR (settings ? 'exhaust' AND jsonb_typeof(settings->'exhaust') IS DISTINCT FROM 'boolean')
  OR NOT EXISTS(SELECT FROM jsonb_array_elements(coalesce(NEW.state->'serviceZones','[]'::jsonb)) z WHERE z->>'kind'='drying'))
 THEN RAISE EXCEPTION 'warehouse_drying_climate_invalid'; END IF;
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.kq_drying_room_projection(layout jsonb, grams integer, capacity integer, volume integer)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE settings jsonb:=layout->'dryingClimate'; devices jsonb; result jsonb; delta int; minutes int;
 has_extractor boolean; relief integer:=0;
BEGIN
 IF layout->'dryingApplianceLayout' IS DISTINCT FROM '1'::jsonb THEN
  RETURN public.kq_drying_load_projection(settings-'exhaust',grams,capacity,volume);
 END IF;
 IF public.kq_drying_climate_projection(settings-'exhaust') IS NULL
  OR (settings ? 'exhaust' AND jsonb_typeof(settings->'exhaust') IS DISTINCT FROM 'boolean') THEN RETURN NULL; END IF;
 devices:=public.kq_dryer_installed(layout);
 has_extractor:=EXISTS(SELECT 1 FROM jsonb_array_elements_text(devices) c WHERE public.kq_dryer_appliance(c)->>'control'='exhaust');
 SELECT jsonb_object_agg(f, coalesce(settings->f='true'::jsonb,false) AND EXISTS(
  SELECT 1 FROM jsonb_array_elements_text(devices) c WHERE public.kq_dryer_appliance(c)->>'control'=f))
 INTO settings FROM unnest(CASE WHEN has_extractor THEN ARRAY['heat','dehumidify','airflow','exhaust'] ELSE ARRAY['heat','dehumidify','airflow'] END) f;
 result:=public.kq_drying_load_projection(settings-'exhaust',grams,capacity,volume);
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
 CROSS JOIN LATERAL public.kq_dryer_appliance(c) a WHERE settings->(a->>'control')='true'::jsonb;
 minutes:=minutes+(result->>'baseMinutes')::int-relief;
 RETURN result||settings||jsonb_build_object('version',CASE WHEN has_extractor THEN 4 ELSE 3 END,'appliances',devices,
  'baseMinutes',minutes,'qualityDeltaCenti',(result->>'qualityDeltaCenti')::int+delta+relief/3,
  'wattHours',round(public.kq_dryer_active_watts(layout,settings)*minutes/60.0)::int);
END $$;

DO $$
DECLARE fn regprocedure; body text;
BEGIN
 FOREACH fn IN ARRAY ARRAY['public.kq_freeze_campaign_drying()'::regprocedure,'public.kq_freeze_drying_method()'::regprocedure] LOOP
  body:=pg_get_functiondef(fn);
  IF position('NOT IN (2,3)' in body)=0 THEN RAISE EXCEPTION 'kq_dryer_version_anchor_changed: %',fn; END IF;
  EXECUTE replace(body,'NOT IN (2,3)','NOT IN (2,3,4)');
 END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.kq_drying_transfer_ready_at(p_state jsonb) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE
  WHEN jsonb_typeof($1->'campaign')='object' AND $1#>'{campaignDrying,climate,version}' IN ('2'::jsonb,'3'::jsonb,'4'::jsonb)
   THEN $1#>>'{campaignDrying,readyAt}'
  WHEN jsonb_typeof($1->'campaign') IS DISTINCT FROM 'object' AND $1#>'{cultureCycle,dryingClimate,version}' IN ('2'::jsonb,'3'::jsonb,'4'::jsonb)
   THEN $1#>>'{cultureCycle,dryingReadyAt}'
 END
$$;

REVOKE ALL ON FUNCTION public.kq_dryer_appliance(text),public.kq_warehouse_validate_drying_climate(),
 public.kq_drying_room_projection(jsonb,integer,integer,integer),public.kq_drying_transfer_ready_at(jsonb)
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
