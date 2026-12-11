BEGIN;
SET LOCAL lock_timeout='5s';

-- Fictional grid reach, not a physical performance or crop handling claim.
CREATE FUNCTION public.kq_dryer_spatial_projection(layout jsonb, method text, climate jsonb)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 WITH zones AS (SELECT z FROM jsonb_array_elements(coalesce(layout->'serviceZones','[]')) z WHERE z->>'kind'='drying'),
 fans AS (SELECT (z->>'x')::int AS x,(z->>'y')::int AS y FROM zones
   WHERE climate->'airflow'='true'::jsonb AND public.kq_dryer_appliance(z->>'deviceCode')->>'control'='airflow'),
 supports AS (SELECT gx AS x,gy AS y FROM zones
  CROSS JOIN LATERAL generate_series((z->>'x')::int,(z->>'x')::int+(z->>'width')::int-1) gx
  CROSS JOIN LATERAL generate_series((z->>'y')::int,(z->>'y')::int+(z->>'height')::int-1) gy
  WHERE CASE method WHEN 'net-dry-trim' THEN z->>'deviceCode'='SJ-DRYIT90'
   WHEN 'rack-wet-trim' THEN z->>'deviceCode' IN ('SIM-DRYING-02','SIM-DRYING-03') ELSE false END),
 totals AS (SELECT count(*)::int AS cells,count(*) FILTER (WHERE NOT EXISTS(SELECT 1 FROM fans f
   WHERE abs(f.x-s.x)+abs(f.y-s.y)<=3))::int AS still FROM supports s)
 SELECT CASE WHEN cells>0 AND layout->'dryingApplianceLayout'='1'::jsonb
  AND layout->'postHarvestLayout'='1'::jsonb AND (climate#>>'{load,capacityGrams}')::int>0 THEN jsonb_build_object(
   'version',1,'cells',cells,'stillCells',still,'spoilagePermille',
   CASE WHEN (climate#>>'{load,estimatedDryGrams}')::int*4>=(climate#>>'{load,capacityGrams}')::int*3
    THEN still*(CASE WHEN climate->'dehumidify'='true'::jsonb THEN 70 WHEN climate->'exhaust'='true'::jsonb THEN 140 ELSE 200 END)/cells
    ELSE 0 END) END
 FROM totals;
$$;

-- Runs after the paid method is known. Carry the original geometry result
-- forward on retries and ignore any snapshot invented by the client.
CREATE FUNCTION public.kq_freeze_dryer_airflow() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE air jsonb:=OLD.state#>'{cultureCycle,dryingAir}'; plan jsonb; lost numeric; remaining numeric;
BEGIN
 NEW.state:=NEW.state#-'{cultureCycle,dryingAir}';
 IF air IS NULL AND OLD.state->>'stageIndex'='4' AND OLD.state->>'phase'='resolved'
  AND NEW.state->>'stageIndex'='5' AND NEW.state->>'phase'='prepare'
  AND NEW.state#>'{cultureCycle,dryingMethod}' IS NOT NULL THEN
  SELECT w.state INTO plan FROM public.kq_warehouse_layouts w WHERE w.user_id=NEW.user_id;
  air:=public.kq_dryer_spatial_projection(plan,NEW.state#>>'{cultureCycle,dryingMethod,code}',NEW.state#>'{cultureCycle,dryingClimate}');
 END IF;
 IF air IS NOT NULL AND NEW.state ? 'cultureCycle' THEN
  NEW.state:=jsonb_set(NEW.state,'{cultureCycle,dryingAir}',air);
 END IF;

 IF OLD.state#>'{cultureCycle,spoiledDryGrams}' IS NOT NULL AND NEW.state ? 'cultureCycle' THEN
  NEW.state:=jsonb_set(NEW.state,'{cultureCycle,spoiledDryGrams}',OLD.state#>'{cultureCycle,spoiledDryGrams}');
 ELSIF air IS NOT NULL AND OLD.state->>'stageIndex'='5' AND OLD.state->>'phase' IS DISTINCT FROM 'complete'
  AND NEW.state->>'phase'='complete' AND (coalesce((NEW.state->>'harvestGrams')::numeric,0)>0
    OR NEW.state#>'{cultureCycle,spoiledDryGrams}' IS NOT NULL) THEN
  lost:=(NEW.state#>>'{cultureCycle,spoiledDryGrams}')::numeric;
  remaining:=(NEW.state->>'harvestGrams')::numeric;
  IF lost IS NULL OR lost<0 OR mod(lost,.1)<>0 OR remaining IS NULL OR remaining<0 OR mod(remaining,.1)<>0
   OR lost*10<>round((remaining+lost)*(air->>'spoilagePermille')::int/100.0)
  THEN RAISE EXCEPTION 'kq_dryer_spoilage_invalid'; END IF;
 ELSE
  NEW.state:=NEW.state#-'{cultureCycle,spoiledDryGrams}';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_zzz_freeze_dryer_airflow BEFORE UPDATE OF state ON public.kq_runs
 FOR EACH ROW EXECUTE FUNCTION public.kq_freeze_dryer_airflow();

REVOKE ALL ON FUNCTION public.kq_dryer_spatial_projection(jsonb,text,jsonb),public.kq_freeze_dryer_airflow()
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
