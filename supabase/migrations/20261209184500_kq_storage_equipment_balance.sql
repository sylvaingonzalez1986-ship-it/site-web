BEGIN;
SET LOCAL lock_timeout='5s';

-- Fictional prices per catalogue sale unit: one shelf or one drum.
-- Preserve the retail reference, the quote rules and any historical receipts.
CREATE OR REPLACE FUNCTION public.kq_warehouse_retail_price(p_code text) RETURNS integer
LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 SELECT CASE p_code
   WHEN 'BROR-JARS-48' THEN 27960
   WHEN 'CURTEC-60L' THEN 14990
   ELSE coalesce((public.kq_warehouse_zone_unit(p_code)->>'unitPriceCents')::integer,
                 public.kq_warehouse_retail_before_zone_units(p_code))
 END;
$$;
REVOKE ALL ON FUNCTION public.kq_warehouse_retail_price(text) FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
