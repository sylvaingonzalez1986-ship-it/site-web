BEGIN;
SET LOCAL lock_timeout='5s';

-- Fictional prices and balance. The catalogue source and watched ratings live
-- beside the UI. Match the fixed catalogue on both sides of the paid quote.
CREATE FUNCTION public.kq_dryer_appliance(p_code text) RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT item FROM jsonb_array_elements($kq$[{"code":"KQ-DRY-FAN","control":"airflow","name":"Ventilateur oscillant Clivex","priceCents":3990,"watts":20,"effectMinutes":0,"qualityCenti":0,"art":"fan","description":"Brasse l’air dans la pièce. Ne retire pas l’humidité.","url":"https://www.growled.fr/ventilateurs/5390-ventilateur-clip-oscillante-clivex-23cm-20w.html"},{"code":"KQ-DRY-DEHU","control":"dehumidify","name":"Déshumidificateur Pure Factory DH-202B","priceCents":21900,"watts":250,"effectMinutes":0,"qualityCenti":0,"art":"dehumidifier","description":"Retire l’humidité de l’air. Utile surtout quand la charge est forte.","url":"https://www.thepurefactory.com/fr/culture-marijuana/controle-climat-cannabis/humidite-controle-climat-cannabis/deshumidificateur-industriel-dh-202b-pure-factory/"},{"code":"KQ-DRY-HEAT-TUBE","control":"heat","name":"Chauffage tubulaire ECOHEAT","priceCents":4490,"watts":45,"effectMinutes":30,"qualityCenti":15,"art":"heater","description":"Chauffe moins vite que le soufflant, mais consomme moins et limite les pertes simulées.","url":"https://www.growled.fr/chauffage-tubulaire/522-chauffage-45w-ecoheat-greenhouse-5034517154265.html"},{"code":"KQ-DRY-HEAT-BLOWER","control":"heat","name":"Chauffage soufflant à thermostat","priceCents":6490,"watts":2000,"effectMinutes":-30,"qualityCenti":-10,"art":"heater","description":"Accélère le cycle, au prix d’une consommation et de pertes simulées plus fortes.","url":"https://www.growled.fr/chauffage-soufflant/2199-chauffage-soufflant-2000w-avec-thermostat-5034517154258.html"}]$kq$::jsonb) item WHERE item->>'code'=p_code;
$$;
ALTER FUNCTION public.kq_warehouse_device(text) RENAME TO kq_warehouse_device_before_dryer_appliances;
CREATE FUNCTION public.kq_warehouse_device(p_code text) RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT coalesce(
  (SELECT jsonb_build_object('code',p_code,'kind','drying','room','storage','tier','economy','purchasable',true,
   'priceCents',a->'priceCents','watts',a->'watts','zoneLayout',jsonb_build_object(
    'unitsPerM2',1,'capacityGramsPerUnit',0,'art','drying'),
   'gameCapacity',jsonb_build_object('value',0,'unit','g'))
  FROM public.kq_dryer_appliance(p_code) a WHERE a IS NOT NULL),
  public.kq_warehouse_device_before_dryer_appliances(p_code));
$$;

CREATE FUNCTION public.kq_dryer_installed(layout jsonb) RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT coalesce(jsonb_agg(z->>'deviceCode' ORDER BY z->>'deviceCode'),'[]') FROM jsonb_array_elements(
  coalesce(layout->'serviceZones','[]')) z WHERE z->>'kind'='drying'
  AND public.kq_dryer_appliance(z->>'deviceCode') IS NOT NULL;
$$;

CREATE FUNCTION public.kq_guard_dryer_appliance_plan() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF TG_OP='UPDATE' AND OLD.state->'dryingApplianceLayout'='1'::jsonb
  AND NEW.state->'dryingApplianceLayout' IS DISTINCT FROM '1'::jsonb
 THEN RAISE EXCEPTION 'kq_dryer_appliance_plan_invalid'; END IF;
 IF NEW.state ? 'dryingApplianceLayout' AND (NEW.state->'dryingApplianceLayout' IS DISTINCT FROM '1'::jsonb
   OR NEW.state->'postHarvestLayout' IS DISTINCT FROM '1'::jsonb) THEN RAISE EXCEPTION 'kq_dryer_appliance_plan_invalid'; END IF;
 IF EXISTS (SELECT 1 FROM jsonb_array_elements(coalesce(NEW.state->'serviceZones','[]')) z
    WHERE public.kq_dryer_appliance(z->>'deviceCode') IS NOT NULL AND (
      NEW.state->'dryingApplianceLayout' IS DISTINCT FROM '1'::jsonb OR z->>'kind' IS DISTINCT FROM 'drying'
      OR z->'width' IS DISTINCT FROM '1'::jsonb OR z->'height' IS DISTINCT FROM '1'::jsonb
      OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(NEW.state->'equipment','[]')) i
        WHERE i->>'code'=z->>'deviceCode' AND coalesce((i->>'quantity')::numeric,0)>=1)))
  OR EXISTS(SELECT 1 FROM jsonb_array_elements_text(public.kq_dryer_installed(NEW.state)) code
    GROUP BY public.kq_dryer_appliance(code)->>'control' HAVING count(*)>1)
  OR (jsonb_array_length(public.kq_dryer_installed(NEW.state))>0 AND NOT EXISTS(
    SELECT 1 FROM jsonb_array_elements(coalesce(NEW.state->'serviceZones','[]')) z
    WHERE z->>'kind'='drying' AND public.kq_dryer_appliance(z->>'deviceCode') IS NULL))
 THEN RAISE EXCEPTION 'kq_dryer_appliance_plan_invalid'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_guard_dryer_appliance_plan BEFORE INSERT OR UPDATE OF state ON public.kq_warehouse_layouts
 FOR EACH ROW EXECUTE FUNCTION public.kq_guard_dryer_appliance_plan();

CREATE FUNCTION public.kq_dryer_active_watts(layout jsonb, settings jsonb) RETURNS integer
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE WHEN layout->'dryingApplianceLayout'='1'::jsonb THEN
  (SELECT coalesce(sum((a->>'watts')::int),0)::int FROM jsonb_array_elements_text(public.kq_dryer_installed(layout)) c
   CROSS JOIN LATERAL public.kq_dryer_appliance(c) a WHERE settings->(a->>'control')='true'::jsonb)
 ELSE 450*(settings->>'heat')::boolean::int+200*(settings->>'dehumidify')::boolean::int+45*(settings->>'airflow')::boolean::int
 END;
$$;

CREATE FUNCTION public.kq_drying_room_projection(layout jsonb, grams integer, capacity integer, volume integer)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE settings jsonb:=layout->'dryingClimate'; devices jsonb; result jsonb; delta int; minutes int;
BEGIN
 IF layout->'dryingApplianceLayout' IS DISTINCT FROM '1'::jsonb THEN
  RETURN public.kq_drying_load_projection(settings,grams,capacity,volume);
 END IF;
 IF public.kq_drying_climate_projection(settings) IS NULL THEN RETURN NULL; END IF;
 devices:=public.kq_dryer_installed(layout);
 SELECT jsonb_object_agg(f, (settings->f='true'::jsonb AND EXISTS(
  SELECT 1 FROM jsonb_array_elements_text(devices) c WHERE public.kq_dryer_appliance(c)->>'control'=f)))
 INTO settings FROM unnest(ARRAY['heat','dehumidify','airflow']) f;
 result:=public.kq_drying_load_projection(settings,grams,capacity,volume);
 IF result->'version' IS DISTINCT FROM '2'::jsonb THEN RETURN NULL; END IF;
 SELECT coalesce(sum((a->>'effectMinutes')::int),0),coalesce(sum((a->>'qualityCenti')::int),0)
 INTO minutes,delta FROM jsonb_array_elements_text(devices) c
 CROSS JOIN LATERAL public.kq_dryer_appliance(c) a WHERE settings->(a->>'control')='true'::jsonb;
 minutes:=minutes+(result->>'baseMinutes')::int;
 RETURN result||jsonb_build_object('version',3,'appliances',devices,'baseMinutes',minutes,
  'qualityDeltaCenti',(result->>'qualityDeltaCenti')::int+delta,
  'wattHours',round(public.kq_dryer_active_watts(layout,settings)*minutes/60.0)::int);
END $$;

CREATE FUNCTION pg_temp.kq_dryer_patch(target regprocedure, old_text text, new_text text) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE body text:=pg_get_functiondef(target);
BEGIN
 IF length(body)-length(replace(body,old_text,''))<>length(old_text)
 THEN RAISE EXCEPTION 'kq_dryer_anchor_changed: %',target; END IF;
 EXECUTE replace(body,old_text,new_text);
END $$;

SELECT pg_temp.kq_dryer_patch('public.kq_freeze_drying_climate()',
 $q$public.kq_drying_load_projection(state->'dryingClimate',$q$, $q$public.kq_drying_room_projection(state,$q$);
SELECT pg_temp.kq_dryer_patch('public.kq_freeze_campaign_drying()',
 $q$public.kq_drying_load_projection(layout->'dryingClimate',$q$, $q$public.kq_drying_room_projection(layout,$q$);
SELECT pg_temp.kq_dryer_patch('public.kq_freeze_campaign_drying()',
 $q$projection->'version' IS DISTINCT FROM '2'::jsonb$q$, $q$coalesce((projection->>'version')::int,0) NOT IN (2,3)$q$);
SELECT pg_temp.kq_dryer_patch('public.kq_freeze_drying_method()',
 $q$original->'version' IS DISTINCT FROM '2'::jsonb$q$, $q$coalesce((original->>'version')::int,0) NOT IN (2,3)$q$);
SELECT pg_temp.kq_dryer_patch('public.kq_freeze_drying_method()',
 $q$public.kq_drying_load_projection(layout->'dryingClimate',grams,capacity,volume)$q$,
 $q$public.kq_drying_room_projection(layout,grams,capacity,volume)$q$);
SELECT pg_temp.kq_dryer_patch('public.kq_freeze_drying_method()',
 $q$climate->'version' IS DISTINCT FROM '2'::jsonb$q$, $q$coalesce((climate->>'version')::int,0) NOT IN (2,3)$q$);
SELECT pg_temp.kq_dryer_patch('public.kq_freeze_drying_method()',
 $q$450*(climate->>'heat')::boolean::integer+200*(climate->>'dehumidify')::boolean::integer
  +45*(climate->>'airflow')::boolean::integer$q$, $q$public.kq_dryer_active_watts(layout,climate)$q$);

CREATE OR REPLACE FUNCTION public.kq_drying_transfer_ready_at(p_state jsonb) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE
  WHEN jsonb_typeof($1->'campaign')='object' AND $1#>'{campaignDrying,climate,version}' IN ('2'::jsonb,'3'::jsonb)
   THEN $1#>>'{campaignDrying,readyAt}'
  WHEN jsonb_typeof($1->'campaign') IS DISTINCT FROM 'object' AND $1#>'{cultureCycle,dryingClimate,version}' IN ('2'::jsonb,'3'::jsonb)
   THEN $1#>>'{cultureCycle,dryingReadyAt}'
 END
$$;

REVOKE ALL ON FUNCTION public.kq_dryer_appliance(text),public.kq_warehouse_device(text),
 public.kq_warehouse_device_before_dryer_appliances(text),public.kq_dryer_installed(jsonb),
 public.kq_guard_dryer_appliance_plan(),public.kq_dryer_active_watts(jsonb,jsonb),
 public.kq_drying_room_projection(jsonb,integer,integer,integer),
 public.kq_drying_transfer_ready_at(jsonb) FROM PUBLIC,anon,authenticated,service_role;

COMMIT;
