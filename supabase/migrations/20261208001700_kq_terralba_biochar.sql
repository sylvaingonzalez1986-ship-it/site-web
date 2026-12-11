BEGIN;
-- Existing volume ingredients keep their millilitres. BIOCHAR1 holds grams by
-- product code, never a conversion; mixes continue to be stored in litres.
COMMENT ON COLUMN public.kq_medium_ingredient_stock.ml IS
 'Legacy name for the per-ingredient count: mL for volume packs, grams for packs exposing packGrams in kq_medium_rules. Do not sum unlike ingredients.';

DO $migration$
DECLARE body text; anchor text;
BEGIN
 body:=pg_get_functiondef('public.kq_medium_rules()'::regprocedure);
 anchor:=$s$'revision',2$s$;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_biochar_revision_anchor'; END IF;
 body:=replace(body,anchor,$s$'revision',3$s$);
 anchor:=$s$'ingredients',jsonb_build_object($s$;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_biochar_ingredient_anchor'; END IF;
 body:=replace(body,anchor,$s$'ingredients',jsonb_build_object(
   'BIOCHAR1',jsonb_build_object('name','Biochar composté Terralba','sourceId',7,'sourceVariant',38,'packGrams',1000,'priceCents',890),$s$);
 anchor:=$s$'recipes',jsonb_build_object($s$;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_biochar_recipe_anchor'; END IF;
 EXECUTE replace(body,anchor,$s$'recipes',jsonb_build_object(
   'biochar-leger',jsonb_build_object('name','Biochar · rétention légère','outputMl',10000,'dryRatePercent',85,
     'inputs',jsonb_build_object('TERREAUH10',10000,'BIOCHAR1',100)),
   'biochar-renforce',jsonb_build_object('name','Biochar · rétention renforcée','outputMl',10000,'dryRatePercent',75,
     'inputs',jsonb_build_object('TERREAUH10',10000,'BIOCHAR1',250)),$s$);

 -- The same atomic stock purchase can handle mass packs. No amount is read
 -- from the browser, and the recipes consume counts of each code separately.
 body:=pg_get_functiondef('public.kq_medium_before_olla(uuid,uuid,jsonb)'::regprocedure);
 anchor:=$s$(info->>'packMl')::bigint$s$;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_biochar_pack_anchor'; END IF;
 EXECUTE replace(body,anchor,$s$COALESCE(info->>'packMl',info->>'packGrams')::bigint$s$);
END
$migration$;

-- Rates and grams per preparation are game balance, not agronomic dosage.
-- Kept within the existing water clock; no direct yield/nutrient multiplier.
COMMIT;
