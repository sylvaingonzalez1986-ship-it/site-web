BEGIN;
-- Terralba 3 / 1587: 100 g, normal public price 4.90 €. A "charge" is a
-- game stock unit, not an instruction about physical application.
DO $migration$
DECLARE body text; anchor text;
BEGIN
 body:=pg_get_functiondef('public.kq_supply_packs()'::regprocedure);
 anchor:=$s$('CARE-TERRALBA-GUANO-P',2990,20);$s$;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_frass_pack_anchor'; END IF;
 EXECUTE replace(body,anchor,$s$('CARE-TERRALBA-GUANO-P',2990,20),('CARE-TERRALBA-FRASS-N',490,10);$s$);

 body:=pg_get_functiondef('public.kq_warehouse_preparation_catalog()'::regprocedure);
 anchor:=$s$('CARE-TERRALBA-GUANO-P','Guano phosphoré Terralba · 2 kg')$s$;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_frass_catalog_anchor'; END IF;
 EXECUTE replace(body,anchor,anchor||$s$,('CARE-TERRALBA-FRASS-N','Déjections de vers de farine · 100 g')$s$);

 body:=pg_get_functiondef('public.kq_supply_run_stock(uuid)'::regprocedure);
 anchor:=$s$p.code IN ('CARE-TERRALBA-EPSOM','CARE-TERRALBA-K51','CARE-TERRALBA-GUANO-P')$s$;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_frass_stock_anchor'; END IF;
 EXECUTE replace(body,anchor,$s$p.code IN ('CARE-TERRALBA-EPSOM','CARE-TERRALBA-K51','CARE-TERRALBA-GUANO-P','CARE-TERRALBA-FRASS-N')$s$);
END
$migration$;
COMMIT;
