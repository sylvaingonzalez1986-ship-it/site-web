BEGIN;
SET LOCAL lock_timeout='5s';

-- The target remains a single anchor in the cutaway. This optional receipt
-- field records the full number of stock units for a zone-wide release.
ALTER TABLE public.kq_care_interventions ADD COLUMN pbi_zone_units integer
 CHECK (pbi_zone_units IS NULL OR (pbi_zone_units BETWEEN 2 AND 1600
  AND target IS NOT NULL AND product_code IN ('CARE-APHIDIUS','CARE-PHYTOSEIULUS',
  'CARE-STRATIOLAELAPS','CARE-SWIRSKII','CARE-ORIUS','CARE-CHRYSOPERLA','CARE-COCCINELLA')));

-- The in-bed shop must also work after sowing. Six predators/parasitoids
-- and the preventive sticky cards previously saw only stock held at sowing.
-- The soil mite already uses the arriving stock branch. Keep using kq_supply_free
-- so other runs' holds, future deliveries and expired batches stay excluded.
DO $stock$
DECLARE
 body text:=pg_get_functiondef('public.kq_supply_run_stock(uuid)'::regprocedure);
 anchor text:=$a$THEN coalesce(f.units,'{}'::int8multirange) ELSE coalesce(i.seed_units*f.units,'{}'::int8multirange) END units$a$;
BEGIN
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN
  RAISE EXCEPTION 'kq_pbi_stock_drift';
 END IF;
 EXECUTE replace(body,anchor,$b$OR (p.code IN ('CARE-APHIDIUS','CARE-PHYTOSEIULUS','CARE-SWIRSKII',
    'CARE-ORIUS','CARE-CHRYSOPERLA','CARE-COCCINELLA','WAREHOUSE-PBI')
    AND EXISTS (SELECT FROM public.kq_runs bed WHERE bed.id=r.run_id AND bed.user_id=p_user
     AND bed.campaign_id IS NULL AND bed.state->'incidentVersion'='1'::jsonb))
   $b$||anchor);
END $stock$;

-- Bind retries to the original scope even after the run has ended. Reuse
-- the existing owner/run/product/cell validation and current inventory.
DO $patch$
DECLARE
 body text:=pg_get_functiondef('public.rpc_kq_care_intervention_receipt(uuid,uuid,uuid,text,jsonb)'::regprocedure);
 anchor text:=$a$'chargedCents',receipt.charged_cents,$a$;
BEGIN
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN
  RAISE EXCEPTION 'kq_pbi_receipt_drift';
 END IF;
 EXECUTE replace(body,anchor,anchor||$a$'pbiCoverage',receipt.pbi_zone_units,$a$);
END $patch$;
REVOKE ALL ON FUNCTION public.rpc_kq_care_intervention_receipt(uuid,uuid,uuid,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_kq_care_intervention_receipt(uuid,uuid,uuid,text,jsonb) TO service_role;

-- A separate RPC keeps a zone request from degrading into one charge on
-- an older database. No client chooses a custom quantity or a unit price.
CREATE FUNCTION public.rpc_kq_apply_pbi_zone(
 p_user_id uuid,p_run_id uuid,p_product_code text,p_request_key uuid,
 p_expected_updated_at timestamptz,p_next_state jsonb,p_simulation jsonb,p_expected_coverage integer
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 r public.kq_runs%ROWTYPE; result jsonb;
 anchor jsonb:=p_next_state#>'{care,applications,-1,target}';
 width integer; area integer; remaining integer; debit integer;
 group_state jsonb; stock record;
BEGIN
 IF p_user_id IS NULL OR p_run_id IS NULL OR p_request_key IS NULL
  OR p_product_code IS NULL OR p_product_code NOT IN ('CARE-APHIDIUS','CARE-PHYTOSEIULUS',
   'CARE-STRATIOLAELAPS','CARE-SWIRSKII','CARE-ORIUS','CARE-CHRYSOPERLA','CARE-COCCINELLA')
  OR p_expected_coverage IS NULL OR p_expected_coverage NOT BETWEEN 2 AND 1600
  OR public.kq_care_sector_shape(anchor) IS NOT TRUE
 THEN RAISE EXCEPTION 'kq_care_invalid_request'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 result:=public.rpc_kq_care_intervention_receipt(p_user_id,p_run_id,p_request_key,p_product_code,anchor);
 IF result IS NOT NULL THEN
  IF result->'pbiCoverage' IS DISTINCT FROM to_jsonb(p_expected_coverage)
   THEN RAISE EXCEPTION 'kq_care_request_mismatch'; END IF;
  RETURN result;
 END IF;
 -- Preserve the wallet-before-run lock order of the single-dose RPC. It
 -- rechecks the exact run revision before making any change.
 SELECT * INTO r FROM public.kq_runs WHERE id=p_run_id AND user_id=p_user_id AND status='active'
  AND campaign_id IS NULL AND warehouse_zone_id=anchor->>'zoneId';
 IF NOT FOUND THEN RAISE EXCEPTION 'kq_run_unavailable'; END IF;
 SELECT (z->>'width')::int,(z->>'width')::int*(z->>'height')::int INTO width,area
  FROM public.kq_care_crop_zones(r.state) z WHERE z->>'id'=r.warehouse_zone_id;
 IF area IS DISTINCT FROM p_expected_coverage OR NOT EXISTS(
   SELECT FROM public.kq_supply_runs(p_user_id) s WHERE s.run_id=p_run_id
   AND s.zone_id=r.warehouse_zone_id AND s.live AND s.area=p_expected_coverage)
  THEN RAISE EXCEPTION 'kq_care_price_changed'; END IF;
 SELECT c INTO group_state FROM jsonb_array_elements(p_simulation->'pbiCohorts') c
  WHERE c->>'receipt'=p_request_key::text AND c->>'zoneId'=r.warehouse_zone_id AND c->>'code'=p_product_code;
 IF group_state#>'{population,coverage}' IS DISTINCT FROM to_jsonb(area)
  OR group_state#>>'{origin,medium}' IS DISTINCT FROM
    (CASE WHEN p_product_code='CARE-STRATIOLAELAPS' THEN 'soil' ELSE 'canopy' END)
  OR anchor->'y' IS DISTINCT FROM '0'::jsonb
  OR anchor->'x' IS DISTINCT FROM to_jsonb(((group_state#>>'{origin,x}')::int*width)/1000)
  THEN RAISE EXCEPTION 'kq_care_invalid_target'; END IF;

 -- The original command books one intervention, one work action, and one
 -- dose. Any stock failure below rolls the whole transaction back.
 result:=public.rpc_kq_apply_incident_care(p_user_id,p_run_id,p_product_code,
   p_request_key,p_expected_updated_at,p_next_state,p_simulation);
 IF result->'replayed' IS DISTINCT FROM 'false'::jsonb THEN
  RAISE EXCEPTION 'kq_care_request_mismatch';
 END IF;
 remaining:=area-1;
 WHILE remaining>0 LOOP
  SELECT s.available,s.legacy_charges,s.reserved INTO stock
    FROM public.kq_supply_run_stock(p_user_id) s WHERE s.run_id=p_run_id AND s.code=p_product_code;
  IF NOT FOUND OR stock.available<remaining THEN RAISE EXCEPTION 'kq_pbi_zone_stock'; END IF;
  -- Historic full-crop passes must be opened one charge at a time.
  debit:=least(remaining,1000,CASE WHEN stock.legacy_charges>0 THEN greatest(stock.reserved,1) ELSE remaining END);
  PERFORM public.kq_warehouse_consume_inputs(p_user_id,p_run_id,jsonb_build_object(p_product_code,debit));
  remaining:=remaining-debit;
 END LOOP;
 UPDATE public.kq_care_interventions SET pbi_zone_units=area
  WHERE user_id=p_user_id AND request_key=p_request_key AND run_id=p_run_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'kq_care_request_mismatch'; END IF;
 RETURN result||jsonb_build_object('inventory',public.kq_warehouse_care_inventory(p_user_id,p_run_id),
   'pbiCoverage',area);
END $$;
REVOKE ALL ON FUNCTION public.rpc_kq_apply_pbi_zone(uuid,uuid,text,uuid,timestamptz,jsonb,jsonb,integer)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_apply_pbi_zone(uuid,uuid,text,uuid,timestamptz,jsonb,jsonb,integer)
 TO service_role;
COMMIT;
