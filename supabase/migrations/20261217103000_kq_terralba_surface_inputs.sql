BEGIN;
SET LOCAL lock_timeout='5s';
-- Terralba regular price for the exact photographed-as-material 100 g offer.
-- One sachet per square metre is an in-game convention, not a usage recommendation.
-- No connection to shop sales or real money.
ALTER TABLE public.kq_bed_mulch_stock DROP CONSTRAINT kq_bed_mulch_stock_code_check,
 ADD CONSTRAINT kq_bed_mulch_stock_code_check CHECK (code IN
 ('residues','leaves','straw','chips','jute','kitchen-compost','garden-greens','coffee-compost',
  'terralba-alfalfa','terralba-nettle','terralba-horsetail','terralba-comfrey'));
ALTER TABLE public.kq_living_beds DROP CONSTRAINT kq_living_beds_mulch_code_check,
 ADD CONSTRAINT kq_living_beds_mulch_code_check CHECK (mulch_code IN
 ('residues','leaves','straw','chips','jute','kitchen-compost','garden-greens','coffee-compost',
  'terralba-alfalfa','terralba-nettle','terralba-horsetail','terralba-comfrey')),
 DROP CONSTRAINT kq_bed_breakdown_layer,
 ADD CONSTRAINT kq_bed_breakdown_layer CHECK (
 (mulch_breakdown_until IS NULL AND mulch_breakdown_mode IS NULL)
 OR (mulch_breakdown_until IS NOT NULL AND mulch_breakdown_mode IS NOT NULL AND
 mulch_code IN ('residues','leaves','straw','chips','kitchen-compost','garden-greens','coffee-compost',
  'terralba-alfalfa','terralba-nettle','terralba-horsetail','terralba-comfrey') AND mulch_since IS NOT NULL
 AND mulch_until IS NOT NULL AND mulch_breakdown_until>mulch_since AND mulch_breakdown_until<=mulch_until));

ALTER FUNCTION public.kq_bed_mulch_options() RENAME TO kq_bed_mulch_options_before_terralba;
CREATE FUNCTION public.kq_bed_mulch_options()
RETURNS TABLE(code text,cents int,collect_minutes int,days int,slow int,matter int,food int)
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT * FROM public.kq_bed_mulch_options_before_terralba()
 UNION ALL VALUES
 ('terralba-alfalfa',490,NULL::int,10,5,2,2),('terralba-nettle',590,NULL::int,9,6,2,2),
 ('terralba-horsetail',690,NULL::int,15,9,1,1),('terralba-comfrey',790,NULL::int,13,7,2,2)
$$;
ALTER FUNCTION public.kq_mulch_nutrient_profile(text) RENAME TO kq_mulch_nutrient_profile_before_terralba;
CREATE FUNCTION public.kq_mulch_nutrient_profile(p_code text)
RETURNS TABLE(n int,p int,k int,shape numeric)
LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 SELECT * FROM public.kq_mulch_nutrient_profile_before_terralba(p_code)
 UNION ALL SELECT v.n,v.p,v.k,v.shape FROM (VALUES
 ('terralba-alfalfa',8,3,5,0.82),('terralba-nettle',7,2,6,0.70),
 ('terralba-horsetail',1,1,3,1.30),('terralba-comfrey',5,4,8,1.10)
 ) v(code,n,p,k,shape) WHERE v.code=p_code
$$;
REVOKE ALL ON FUNCTION public.kq_bed_mulch_options(),public.kq_mulch_nutrient_profile(text)
 FROM PUBLIC,anon,authenticated,service_role;

DO $apply$
DECLARE fn record; definition text; revised text; examined int:=0;
BEGIN
 FOR fn IN
  SELECT p.oid::regprocedure AS signature, p.proname
  FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace
  WHERE n.nspname='public' AND p.proname IN (
   'kq_bed_woodlouse_capacity','kq_bed_breakdown_on_cover','kq_bed_habitat_project',
   'kq_bed_mulch_nutrient_checkpoint','kq_bed_worm_life_sample','kq_bed_rest_project',
   'kq_bed_arthropods_advance','kq_bed_mycelium_advance','kq_bed_nitrogen_settle',
   'kq_bed_pockets_sample','kq_medium_before_companions','kq_bed_mycorrhiza_p')
 LOOP
  definition:=pg_catalog.pg_get_functiondef(fn.signature);
  revised:=replace(definition,
   $s$'kitchen-compost','garden-greens','coffee-compost')$s$,
   $s$'kitchen-compost','garden-greens','coffee-compost','terralba-alfalfa','terralba-nettle','terralba-horsetail','terralba-comfrey')$s$);
  IF revised<>definition THEN EXECUTE revised; examined:=examined+1; END IF;
 END LOOP;
 IF examined<>12 THEN RAISE EXCEPTION 'kq_terralba_surface_inputs_anchor: %',examined; END IF;
END $apply$;
COMMIT;
