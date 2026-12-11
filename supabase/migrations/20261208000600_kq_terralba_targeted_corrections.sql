BEGIN;
DO $migration$
DECLARE old_packs text; old_catalog text; old_stock text;
 stock_anchor text:=$a$coalesce(i.seed_units*f.units,'{}'::int8multirange) units$a$;
BEGIN
 old_packs:=pg_get_functiondef('public.kq_supply_packs()'::regprocedure);
 IF strpos(old_packs,$a$('CARE-TERRALBA-LC1',690,10);$a$)=0 THEN
   RAISE EXCEPTION 'kq_terralba_corrections_pack_anchor';
 END IF;
 EXECUTE replace(old_packs,$a$('CARE-TERRALBA-LC1',690,10);$a$,
   $b$('CARE-TERRALBA-LC1',690,10),('CARE-TERRALBA-EPSOM',320,10),('CARE-TERRALBA-K51',389,10),('CARE-TERRALBA-GUANO-P',2990,20);$b$);
 old_catalog:=pg_get_functiondef('public.kq_warehouse_preparation_catalog()'::regprocedure);
 IF strpos(old_catalog,$a$('CARE-TERRALBA-LC1','Lombricompost Terralba · 1 kg'))$a$)=0 THEN
   RAISE EXCEPTION 'kq_terralba_corrections_catalog_anchor';
 END IF;
 EXECUTE replace(old_catalog,$a$('CARE-TERRALBA-LC1','Lombricompost Terralba · 1 kg'))$a$,
   $b$('CARE-TERRALBA-LC1','Lombricompost Terralba · 1 kg'),('CARE-TERRALBA-EPSOM','Sel d’Epsom Terralba · 100 g'),('CARE-TERRALBA-K51','Sulfate de potassium K51 · 100 g'),('CARE-TERRALBA-GUANO-P','Guano phosphoré Terralba · 2 kg'))$b$);
 -- These are reactive corrections, not inputs allocated at sowing. Eligible
 -- living zones share the unreserved stock under the existing atomic debit.
 old_stock:=pg_get_functiondef('public.kq_supply_run_stock(uuid)'::regprocedure);
 IF strpos(old_stock,stock_anchor)=0 THEN
   RAISE EXCEPTION 'kq_terralba_corrections_stock_anchor';
 END IF;
 EXECUTE replace(old_stock,stock_anchor,$b$CASE WHEN p.code IN ('CARE-TERRALBA-EPSOM','CARE-TERRALBA-K51','CARE-TERRALBA-GUANO-P')
   THEN coalesce(f.units,'{}'::int8multirange) ELSE coalesce(i.seed_units*f.units,'{}'::int8multirange) END units$b$);
END $migration$;
COMMIT;
