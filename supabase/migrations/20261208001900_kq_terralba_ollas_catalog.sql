BEGIN;
-- Two real 1.5 L variants with equal reserve. The duration is a fictional
-- balance parameter, shared because no source shows a comparative flow rate.
CREATE OR REPLACE FUNCTION public.kq_olla_catalog() RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT jsonb_build_object(
 'terr-bottle-1',jsonb_build_object('name','Olla bouteille Terralba','sourceId',1216,'sourceVariant',4322,'priceCents',1890,'capacityMl',1000,'zoneMaxM2',1,'gameSeconds',172800),
 'terr-triangle-15',jsonb_build_object('name','Olla triangle Terralba','sourceId',1222,'sourceVariant',4335,'priceCents',1990,'capacityMl',1500,'fillLimitMlPerM2',1500,'zoneMaxM2',1,'gameSeconds',259200),
 'wepot-15',jsonb_build_object('name','Olla Wepot','sourceId',29,'sourceVariant',169,'priceCents',1990,'capacityMl',1500,'fillLimitMlPerM2',1500,'zoneMaxM2',1,'gameSeconds',259200),
 'lutton-4',jsonb_build_object('name','Olla Lutton','sourceId',30,'sourceVariant',175,'priceCents',3600,'capacityMl',4000,'zoneMaxM2',4,'gameSeconds',518400));
$$;
DO $migration$
DECLARE body text; anchor text;
BEGIN
 body:=pg_get_functiondef('public.kq_medium_before_pots(uuid,uuid,jsonb)'::regprocedure);
 anchor:=$s$least((info->>'capacityMl')::int,n.area*1000)$s$;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_olla_fill_limit_anchor'; END IF;
 EXECUTE replace(body,anchor,$s$least((info->>'capacityMl')::int,n.area*COALESCE((info->>'fillLimitMlPerM2')::int,1000))$s$);
END
$migration$;

REVOKE ALL ON FUNCTION public.kq_olla_catalog() FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
