BEGIN;
SET LOCAL lock_timeout='5s';

-- The first ordinary cell receipt also fixes the scope of the whole-zone
-- command. Old receipts remain valid and continue to represent one cell.
ALTER TABLE public.kq_care_interventions ADD COLUMN input_zone_units integer
 CHECK (input_zone_units IS NULL OR (input_zone_units BETWEEN 2 AND 100
  AND target IS NOT NULL AND product_code IS NOT NULL AND pbi_zone_units IS NULL));

DO $patch$
DECLARE
 body text:=pg_get_functiondef('public.rpc_kq_care_intervention_receipt(uuid,uuid,uuid,text,jsonb)'::regprocedure);
 anchor text:=$a$'chargedCents',receipt.charged_cents,$a$;
BEGIN
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN
  RAISE EXCEPTION 'kq_input_zone_receipt_drift';
 END IF;
 EXECUTE replace(body,anchor,anchor||$a$'inputCoverage',receipt.input_zone_units,$a$);
END $patch$;
REVOKE ALL ON FUNCTION public.rpc_kq_care_intervention_receipt(uuid,uuid,uuid,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_kq_care_intervention_receipt(uuid,uuid,uuid,text,jsonb) TO service_role;

-- The server prepares a deterministic sequence of existing cell treatments.
-- All stock, work, state and receipt operations use their existing RPCs
-- inside ONE database transaction. Any failure rolls all of them back.
CREATE FUNCTION public.rpc_kq_apply_input_zone(
 p_user_id uuid,p_run_id uuid,p_product_code text,p_request_key uuid,
 p_expected_updated_at timestamptz,p_target jsonb,p_expected_coverage integer,p_steps jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 r public.kq_runs%ROWTYPE; result jsonb; item jsonb; index_no integer:=0;
 width integer; area integer; target jsonb; key uuid; revision timestamptz:=p_expected_updated_at;
BEGIN
 IF p_user_id IS NULL OR p_run_id IS NULL OR p_request_key IS NULL OR p_expected_updated_at IS NULL
  OR p_product_code IS NULL OR public.kq_care_price(p_product_code) IS NULL
  OR cardinality(public.kq_care_pbi_pests(p_product_code))<>0
  OR p_expected_coverage NOT BETWEEN 2 AND 100 OR p_expected_coverage IS NULL
  OR public.kq_care_sector_shape(p_target) IS NOT TRUE
  OR p_target->'x' IS DISTINCT FROM '0'::jsonb OR p_target->'y' IS DISTINCT FROM '0'::jsonb
  OR jsonb_typeof(p_steps) IS DISTINCT FROM 'array'
  OR jsonb_array_length(p_steps) IS DISTINCT FROM p_expected_coverage
 THEN RAISE EXCEPTION 'kq_care_invalid_request'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 result:=public.rpc_kq_care_intervention_receipt(p_user_id,p_run_id,p_request_key,p_product_code,p_target);
 IF result IS NOT NULL THEN
  IF result->'inputCoverage' IS DISTINCT FROM to_jsonb(p_expected_coverage)
   THEN RAISE EXCEPTION 'kq_care_request_mismatch'; END IF;
  RETURN result;
 END IF;
 SELECT * INTO r FROM public.kq_runs WHERE id=p_run_id AND user_id=p_user_id AND status='active'
  AND campaign_id IS NULL AND warehouse_zone_id=p_target->>'zoneId';
 IF NOT FOUND OR r.state->'incidentVersion' IS DISTINCT FROM '1'::jsonb
 THEN RAISE EXCEPTION 'kq_run_unavailable'; END IF;
 SELECT (z->>'width')::int,(z->>'width')::int*(z->>'height')::int INTO width,area
  FROM public.kq_care_crop_zones(r.state) z WHERE z->>'id'=r.warehouse_zone_id;
 IF area IS DISTINCT FROM p_expected_coverage THEN RAISE EXCEPTION 'kq_care_price_changed'; END IF;
 IF revision IS DISTINCT FROM r.updated_at THEN RAISE EXCEPTION 'kq_stale_run'; END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(p_steps) LOOP
  target:=jsonb_build_object('zoneId',r.warehouse_zone_id,'x',index_no%width,'y',index_no/width);
  key:=(item->>'key')::uuid;
  IF key IS NULL OR (index_no=0 AND key IS DISTINCT FROM p_request_key)
    OR (index_no>0 AND key=p_request_key)
    OR item->'target' IS DISTINCT FROM target
    OR item#>'{care,applications,-1,target}' IS DISTINCT FROM target
  THEN RAISE EXCEPTION 'kq_care_invalid_target'; END IF;
  result:=public.rpc_kq_apply_incident_care(p_user_id,p_run_id,p_product_code,key,
    revision,jsonb_set(r.state,'{care}',item->'care',true),item->'simulation');
  IF result->'replayed' IS DISTINCT FROM 'false'::jsonb OR result->'chargedCents' IS DISTINCT FROM '0'::jsonb
  THEN RAISE EXCEPTION 'kq_care_request_mismatch'; END IF;
  -- Reread the row within the transaction; the ordinary RPC owns its revision
  -- and may persist other validated information in addition to the care.
  SELECT * INTO STRICT r FROM public.kq_runs WHERE id=p_run_id AND user_id=p_user_id;
  revision:=r.updated_at;
  index_no:=index_no+1;
 END LOOP;
 UPDATE public.kq_care_interventions SET input_zone_units=area
  WHERE user_id=p_user_id AND request_key=p_request_key AND run_id=p_run_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'kq_care_request_mismatch'; END IF;
 RETURN result||jsonb_build_object('inputCoverage',area);
END $$;
REVOKE ALL ON FUNCTION public.rpc_kq_apply_input_zone(uuid,uuid,text,uuid,timestamptz,jsonb,integer,jsonb)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_apply_input_zone(uuid,uuid,text,uuid,timestamptz,jsonb,integer,jsonb)
 TO service_role;
COMMIT;
