BEGIN;

-- This supplemental metadata is invisible to the action/treasury engines.
-- Preserve it during existing whole-state updates, including an action whose
-- optimistic token was read before the supplemental receipt was installed.
CREATE FUNCTION public.kq_preserve_harvest_mass_receipt()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF OLD.state ? 'harvestMassReceipt' THEN
    NEW.state := (NEW.state - 'harvestMassReceiptPending') ||
      jsonb_build_object('harvestMassReceipt', OLD.state->'harvestMassReceipt');
  ELSIF OLD.state->>'harvestMassReceiptPending' = '1' AND NOT (NEW.state ? 'harvestMassReceipt') THEN
    NEW.state := NEW.state || '{"harvestMassReceiptPending":1}';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.kq_preserve_harvest_mass_receipt() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER zzzz_kq_preserve_harvest_mass_receipt BEFORE UPDATE OF state ON public.kq_runs
  FOR EACH ROW EXECUTE FUNCTION public.kq_preserve_harvest_mass_receipt();

CREATE FUNCTION public.rpc_kq_record_harvest_mass_receipt(
  p_user_id uuid, p_run_id uuid, p_expected_updated_at timestamptz, p_receipt jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  target public.kq_runs%ROWTYPE;
  dry numeric;
  water numeric;
BEGIN
  SELECT * INTO target FROM public.kq_runs WHERE id = p_run_id AND user_id = p_user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'kq_mass_receipt_run_missing'; END IF;
  IF target.state ? 'harvestMassReceipt' THEN RETURN target.state->'harvestMassReceipt'; END IF;
  IF target.updated_at IS DISTINCT FROM p_expected_updated_at THEN RAISE EXCEPTION 'kq_mass_receipt_stale'; END IF;
  IF target.status <> 'active' OR target.state->>'stageIndex' IS DISTINCT FROM '5'
    OR target.state->>'rulesVersion' IS DISTINCT FROM '3'
    OR target.state->>'farmObservationVersion' IS DISTINCT FROM '1'
    OR target.state->>'harvestMassReceiptPending' IS DISTINCT FROM '1'
    OR target.state ? 'campaign' OR target.warehouse_zone_id IS NULL THEN
    RAISE EXCEPTION 'kq_mass_receipt_ineligible';
  END IF;
  IF p_receipt->>'version' IS DISTINCT FROM '1' OR p_receipt->>'ruleVersion' IS DISTINCT FROM '1'
    OR p_receipt->>'basis' IS DISTINCT FROM 'flowers-only'
    OR p_receipt->>'lotId' IS DISTINCT FROM p_run_id::text
    OR p_receipt->>'zoneId' IS DISTINCT FROM target.warehouse_zone_id
    OR p_receipt->>'varietyCode' IS DISTINCT FROM target.state->>'varietyCode'
    OR p_receipt->>'harvestedAt' IS DISTINCT FROM target.state#>>'{cultureCycle,harvestedAt}'
    OR jsonb_typeof(p_receipt->'dryReferenceGrams') IS DISTINCT FROM 'number'
    OR jsonb_typeof(p_receipt->'initialWaterGrams') IS DISTINCT FROM 'number'
    OR jsonb_typeof(p_receipt->'initialFreshGrams') IS DISTINCT FROM 'number' THEN
    RAISE EXCEPTION 'kq_mass_receipt_invalid';
  END IF;
  dry := (p_receipt->>'dryReferenceGrams')::numeric;
  water := (p_receipt->>'initialWaterGrams')::numeric;
  IF dry < 0 OR dry <> round(dry,1) OR water <> round(dry * 7 / 3, 1)
    OR (p_receipt->>'initialFreshGrams')::numeric <> dry + water THEN
    RAISE EXCEPTION 'kq_mass_receipt_invalid';
  END IF;
  UPDATE public.kq_runs SET state = (state - 'harvestMassReceiptPending') ||
    jsonb_build_object('harvestMassReceipt',p_receipt) WHERE id = p_run_id;
  RETURN p_receipt;
END $$;
REVOKE ALL ON FUNCTION public.rpc_kq_record_harvest_mass_receipt(uuid,uuid,timestamptz,jsonb)
  FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_record_harvest_mass_receipt(uuid,uuid,timestamptz,jsonb) TO service_role;
COMMIT;
