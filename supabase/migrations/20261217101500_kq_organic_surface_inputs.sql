BEGIN;
SET LOCAL lock_timeout='5s';
-- Each unit treats 1 m² in the simulation. Prices, time, durations and returns are gameplay only.
-- Reuse the one existing surface layer, receipt, stock, and nutrient account.
ALTER TABLE public.kq_bed_mulch_stock DROP CONSTRAINT kq_bed_mulch_stock_code_check,
 ADD CONSTRAINT kq_bed_mulch_stock_code_check CHECK (code IN
 ('residues','leaves','straw','chips','jute','kitchen-compost','garden-greens','coffee-compost'));
ALTER TABLE public.kq_living_beds DROP CONSTRAINT kq_living_beds_mulch_code_check,
 ADD CONSTRAINT kq_living_beds_mulch_code_check CHECK (mulch_code IN
 ('residues','leaves','straw','chips','jute','kitchen-compost','garden-greens','coffee-compost'));

ALTER TABLE public.kq_living_beds DROP CONSTRAINT kq_bed_breakdown_layer,
 ADD CONSTRAINT kq_bed_breakdown_layer CHECK (
 (mulch_breakdown_until IS NULL AND mulch_breakdown_mode IS NULL)
 OR (mulch_breakdown_until IS NOT NULL AND mulch_breakdown_mode IS NOT NULL AND
 mulch_code IN ('residues','leaves','straw','chips','kitchen-compost','garden-greens','coffee-compost') AND mulch_since IS NOT NULL
 AND mulch_until IS NOT NULL AND mulch_breakdown_until>mulch_since AND mulch_breakdown_until<=mulch_until)),
 DROP CONSTRAINT kq_living_beds_nitrogen_floor_check,
 ADD CONSTRAINT kq_living_beds_nitrogen_floor_check CHECK(nitrogen_floor BETWEEN 0 AND 9);

CREATE OR REPLACE FUNCTION public.kq_bed_mulch_options()
RETURNS TABLE(code text,cents int,collect_minutes int,days int,slow int,matter int,food int)
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 VALUES ('residues',NULL::int,NULL::int,12,15,2,2),('leaves',500,105,10,12,2,2),
 ('straw',450,90,16,18,1,1),('chips',650,150,30,10,2,1),('jute',950,NULL,24,16,0,0),
 ('kitchen-compost',650,60,14,7,3,2),('garden-greens',NULL,45,8,6,1,2),
 ('coffee-compost',NULL,90,12,4,2,1);
$$;
CREATE OR REPLACE FUNCTION public.kq_mulch_nutrient_profile(p_code text)
RETURNS TABLE(n int,p int,k int,shape numeric)
LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 SELECT v.n,v.p,v.k,v.shape FROM (VALUES
 ('residues',8,5,5,1.20),('leaves',6,3,7,0.70),
 ('straw',2,2,9,1.00),('chips',1,1,2,1.65),('jute',0,0,0,1.00),
 ('kitchen-compost',8,6,7,0.90),('garden-greens',5,2,6,0.65),
 ('coffee-compost',9,2,3,1.12)
 ) v(code,n,p,k,shape) WHERE v.code=p_code
$$;

-- Extend the recognized organic material in the existing pathways, retaining the
-- old exclusion of 'residues' in the separate nitrogen-account checkpoints.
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
   $s$('residues','leaves','straw','chips')$s$,
   $s$('residues','leaves','straw','chips','kitchen-compost','garden-greens','coffee-compost')$s$);
  revised:=replace(revised,$s$('leaves','straw','chips')$s$,
   $s$('leaves','straw','chips','kitchen-compost','garden-greens','coffee-compost')$s$);
  IF revised<>definition THEN EXECUTE revised; examined:=examined+1; END IF;
 END LOOP;
 IF examined<>12 THEN RAISE EXCEPTION 'kq_organic_surface_inputs_anchor: %',examined; END IF;
END $apply$;
COMMIT;
