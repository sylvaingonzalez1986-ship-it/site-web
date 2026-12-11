BEGIN;
-- Add an independent, dated product pack. Existing stock, codes and prices are unaffected.
DO $migration$
DECLARE old_packs text; old_catalog text;
BEGIN
 old_packs:=pg_get_functiondef('public.kq_supply_packs()'::regprocedure);
 IF strpos(old_packs,$a$('CARE-BLUE-TRAPS',1188,10);$a$)=0 THEN
   RAISE EXCEPTION 'kq_terralba_pack_anchor';
 END IF;
 EXECUTE replace(old_packs,$a$('CARE-BLUE-TRAPS',1188,10);$a$,
   $b$('CARE-BLUE-TRAPS',1188,10),('CARE-TERRALBA-LC1',690,10);$b$);
 old_catalog:=pg_get_functiondef('public.kq_warehouse_preparation_catalog()'::regprocedure);
 IF strpos(old_catalog,$a$('CARE-BLUE-TRAPS','Plaques bleues engluées'))$a$)=0 THEN
   RAISE EXCEPTION 'kq_terralba_catalog_anchor';
 END IF;
 EXECUTE replace(old_catalog,$a$('CARE-BLUE-TRAPS','Plaques bleues engluées'))$a$,
   $b$('CARE-BLUE-TRAPS','Plaques bleues engluées'),('CARE-TERRALBA-LC1','Lombricompost Terralba · 1 kg'))$b$);
END $migration$;
COMMIT;
