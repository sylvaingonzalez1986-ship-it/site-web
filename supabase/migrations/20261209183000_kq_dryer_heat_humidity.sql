BEGIN;
SET LOCAL lock_timeout='5s';

-- Fictional support-level humidity: heat and stagnation can coexist. Only
-- the stagnation branch drives spoilage. Historic lot snapshots stay frozen.
CREATE OR REPLACE FUNCTION public.kq_dryer_spatial_projection(layout jsonb, method text, climate jsonb)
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
 , humidity AS (
  SELECT public.kq_dryer_humidity_projection(
   (climate#>>'{load,estimatedDryGrams}')::int, (climate#>>'{load,capacityGrams}')::int, (climate#>>'{load,roomM3}')::int,
   climate->'dehumidify'='true'::jsonb, coalesce(climate->'exhaust'='true'::jsonb,false)) AS rh,
   CASE WHEN climate->>'version'='5' THEN coalesce((climate->>'heatAromaLoss')::int,0) ELSE 0 END AS heat
 )
 , trial AS (
  SELECT cells,still,rh,heat, CASE WHEN cells>0 THEN (8*still+cells/2)/cells ELSE 0 END AS lag
  FROM totals CROSS JOIN humidity
 ), curves AS (
  SELECT *, rh||jsonb_build_object('mid',least((rh->>'peak')::int,(rh->>'mid')::int+lag),
    'end',least((rh->>'peak')::int,(rh->>'mid')::int+lag,(rh->>'end')::int+lag)) AS wet
  FROM trial
 )
 SELECT CASE WHEN cells>0 AND layout->'dryingApplianceLayout'='1'::jsonb
  AND layout->'postHarvestLayout'='1'::jsonb AND rh IS NOT NULL THEN jsonb_build_object(
   'version',2,'cells',cells,'stillCells',still,'humidity',rh,'spoilagePermille',
   still*least(200,greatest(0,(wet->>'peak')::int-65)*8+greatest(0,(wet->>'mid')::int-60)*4)/cells)
   || CASE WHEN heat>0 OR still>0 THEN jsonb_build_object('version',3,'ambientHumidity',rh,
     'stagnantHumidity',wet,'heatAromaLoss',heat,'humidity',CASE WHEN heat>0 THEN
       rh||jsonb_build_object('mid',greatest(38,(rh->>'mid')::int-heat*3/4),
         'end',greatest(38,(rh->>'end')::int-heat)) ELSE wet END)
      ELSE '{}'::jsonb END END
 FROM curves;
$$;

COMMIT;
