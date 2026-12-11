BEGIN;
SET LOCAL lock_timeout='5s';

-- Fictional room RH profile. Match kq-dryer-humidity.ts; not wet mass, water activity or a real drying protocol.
-- The existing freeze trigger still carries forward any v1 or v2 snapshot already saved.
CREATE FUNCTION public.kq_dryer_humidity_projection(grams integer, capacity integer, volume integer, dehumidify boolean, exhaust boolean)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE STRICT SET search_path='' AS $$
DECLARE fill int; density int; removal int; tail int; peak int;
BEGIN
 IF least(grams,capacity,volume)<=0 THEN RETURN NULL; END IF;
 fill:=least(150,100*grams/capacity);
 density:=least(12,2*grams/volume);
 removal:=(CASE WHEN dehumidify THEN least(16,3200/volume) ELSE 0 END)
   +(CASE WHEN exhaust THEN least(9,2000/volume) ELSE 0 END);
 tail:=greatest(55,58+(fill+11)/12-removal*3/4);
 peak:=least(96,greatest(59,tail+1,58+(fill+3)/4+density-removal));
 RETURN jsonb_build_object('start',58,'peak',peak,'mid',tail+(peak-tail)*45/100,'end',tail);
END $$;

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
   climate->'dehumidify'='true'::jsonb, coalesce(climate->'exhaust'='true'::jsonb,false)) AS rh
 )
 SELECT CASE WHEN cells>0 AND layout->'dryingApplianceLayout'='1'::jsonb
  AND layout->'postHarvestLayout'='1'::jsonb AND rh IS NOT NULL THEN jsonb_build_object(
   'version',2,'cells',cells,'stillCells',still,'humidity',rh,'spoilagePermille',
   still*least(200,greatest(0,(rh->>'peak')::int-65)*8+greatest(0,(rh->>'mid')::int-60)*4)/cells) END
 FROM totals CROSS JOIN humidity;
$$;

REVOKE ALL ON FUNCTION public.kq_dryer_humidity_projection(integer,integer,integer,boolean,boolean) FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
