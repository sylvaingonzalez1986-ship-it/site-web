BEGIN;
SET LOCAL lock_timeout='5s';

-- Only an explicit purchase creates a successor. Disused assets remain owned
-- and identifiable, but automatic binding must not put a retired unit back.
CREATE FUNCTION public.kq_postharvest_bind_replacement() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE plan jsonb;
BEGIN
 UPDATE public.kq_postharvest_assets SET bound_slot=OLD.bound_slot
 WHERE user_id=NEW.user_id AND id=NEW.replaced_by AND code=OLD.code AND bound_slot IS NULL
   AND parked_at IS NULL AND replaced_by IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION 'room_life_swap_unconfirmed'; END IF;
 SELECT state INTO plan FROM public.kq_warehouse_layouts WHERE user_id=NEW.user_id;
 PERFORM public.kq_postharvest_sync_config(NEW.user_id,plan,NEW.parked_at);
 RETURN NEW;
END $$;
-- Alphabetical order is intentional: checkpoint old slope BEFORE, install the
-- paid unit and move the service window AFTER, then restart the two consumers.
CREATE TRIGGER kq_before_swap BEFORE UPDATE OF replaced_by ON public.kq_postharvest_assets
 FOR EACH ROW WHEN(OLD.bound_slot IS NOT NULL AND NEW.replaced_by IS NOT NULL)
 EXECUTE FUNCTION public.kq_dryer_service_checkpoint();
CREATE TRIGGER kq_a_swap_bind AFTER UPDATE OF replaced_by ON public.kq_postharvest_assets
 FOR EACH ROW WHEN(OLD.bound_slot IS NOT NULL AND NEW.replaced_by IS NOT NULL)
 EXECUTE FUNCTION public.kq_postharvest_bind_replacement();
CREATE TRIGGER kq_b_swap_dryer AFTER UPDATE OF replaced_by ON public.kq_postharvest_assets
 FOR EACH ROW WHEN(OLD.bound_slot LIKE 'dry:%' AND NEW.replaced_by IS NOT NULL)
 EXECUTE FUNCTION public.kq_dryer_service_checkpoint();
CREATE TRIGGER kq_b_swap_storage AFTER UPDATE OF replaced_by ON public.kq_postharvest_assets
 FOR EACH ROW WHEN(OLD.bound_slot LIKE 'storage:%' AND NEW.replaced_by IS NOT NULL)
 EXECUTE FUNCTION public.kq_storage_repaired_climate();

-- Same catalogue, rounded installation cost and conversion credit as an
-- ordinary single-unit warehouse quote. No extra sales channel for old models.
CREATE FUNCTION public.kq_postharvest_replacement_quote(who uuid,asset uuid)
RETURNS jsonb LANGUAGE sql STABLE STRICT SET search_path='' AS $$
 SELECT jsonb_build_object('deviceCents',base,'installationCents',total-base,
  'priceCents',total,'creditCents',least(total,w.migration_credit_cents),
  'costCents',greatest(0,total-w.migration_credit_cents))
 FROM public.kq_postharvest_assets a
 JOIN public.kq_warehouse_layouts w ON w.user_id=a.user_id
 CROSS JOIN LATERAL public.kq_warehouse_device(a.code) spec
 CROSS JOIN LATERAL (SELECT (spec->>'priceCents')::int AS base) d
 CROSS JOIN LATERAL (SELECT base + round(base*0.15)::int AS total) unit_price
 WHERE a.user_id=who AND a.id=asset AND a.bound_slot IS NOT NULL
 AND (public.kq_dryer_appliance(a.code) IS NOT NULL OR a.code IN
    ('SIM-STORAGE-CLIMATE-01','SIM-STORAGE-CLIMATE-02','SIM-STORAGE-CLIMATE-03'))
 AND base>0 AND spec->'purchasable' IS DISTINCT FROM 'false'::jsonb
 AND (SELECT (e->>'quantity')::int FROM jsonb_array_elements(w.state->'equipment') e WHERE e->>'code'=a.code) BETWEEN 1 AND 99999
$$;

CREATE OR REPLACE FUNCTION public.rpc_kq_postharvest_life_read(p_user_id uuid,p_asset_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE report jsonb; offer jsonb;
BEGIN
 report:=public.kq_postharvest_life_report(p_user_id,p_asset_id,public.kq_room_life_now());
 IF report IS NULL THEN RAISE EXCEPTION 'room_life_machine_unavailable'; END IF;
 IF report->'operational'='false'::jsonb THEN
  offer:=public.kq_postharvest_replacement_quote(p_user_id,p_asset_id);
  IF offer IS NOT NULL THEN report:=report||jsonb_build_object('replacement',offer); END IF;
 END IF;
 RETURN report;
END $$;

CREATE FUNCTION public.rpc_kq_postharvest_replace(p_user_id uuid,p_asset_id uuid,p_revision integer,
 p_expected_cost_cents integer,p_expected_credit_cents integer,p_request_key uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 prior public.kq_room_life_repair_actions%ROWTYPE;
 wanted text:='swap:postharvest:'||p_asset_id::text;
 layout public.kq_warehouse_layouts%ROWTYPE;
 before_report jsonb; after_report jsonb; offer jsonb; equipment jsonb; receipt jsonb;
 tick timestamptz; fresh uuid; model text; slot text; total int; basis int;
BEGIN
 IF p_user_id IS NULL OR p_asset_id IS NULL OR p_request_key IS NULL OR p_revision IS NULL OR p_revision<1
  OR p_expected_cost_cents IS NULL OR p_expected_cost_cents NOT BETWEEN 0 AND 715827882
  OR p_expected_credit_cents IS NULL OR p_expected_credit_cents NOT BETWEEN 0 AND 715827882
 THEN RAISE EXCEPTION 'room_life_repair_invalid'; END IF;
 IF NOT EXISTS(SELECT FROM public.kq_room_life_preview_accounts WHERE user_id=p_user_id)
 THEN RAISE EXCEPTION 'room_life_preview_disabled'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 SELECT * INTO prior FROM public.kq_room_life_repair_actions
  WHERE user_id=p_user_id AND request_key=p_request_key;
 IF FOUND THEN
  IF (prior.asset_id,prior.expected,prior.expected_cost_cents,(prior.receipt->>'creditCents')::int)
    IS DISTINCT FROM (wanted,p_revision,p_expected_cost_cents,p_expected_credit_cents)
  THEN RAISE EXCEPTION 'room_life_repair_mismatch'; END IF;
  RETURN prior.receipt||'{"replayed":true}'::jsonb;
 END IF;
 IF EXISTS(SELECT FROM public.kq_warehouse_receipts WHERE user_id=p_user_id AND request_key=p_request_key)
 THEN RAISE EXCEPTION 'warehouse_request_mismatch'; END IF;

 SELECT * INTO layout FROM public.kq_warehouse_layouts WHERE user_id=p_user_id;
 SELECT code,bound_slot INTO model,slot FROM public.kq_postharvest_assets WHERE user_id=p_user_id AND id=p_asset_id;
 before_report:=public.rpc_kq_postharvest_life_read(p_user_id,p_asset_id);
 IF (before_report->>'revision')::int IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'room_life_state_changed'; END IF;
 IF before_report->'operational' IS DISTINCT FROM 'false'::jsonb THEN RAISE EXCEPTION 'room_life_still_operational'; END IF;
 offer:=before_report->'replacement';
 IF (offer->>'costCents')::int IS DISTINCT FROM p_expected_cost_cents
  OR (offer->>'creditCents')::int IS DISTINCT FROM p_expected_credit_cents
 THEN RAISE EXCEPTION 'room_life_price_changed'; END IF;
 total:=(offer->>'priceCents')::int;
 basis:=floor((offer->>'deviceCents')::numeric*p_expected_cost_cents/total)::int;
 SELECT jsonb_agg(CASE WHEN e->>'code'=model THEN jsonb_set(e,'{quantity}',to_jsonb((e->>'quantity')::int+1))
  ELSE e END ORDER BY n) INTO equipment FROM jsonb_array_elements(layout.state->'equipment') WITH ORDINALITY AS owned(e,n);

 -- Normal purchase code performs settlement, debit, asset capitalization,
 -- inventory update (+1), quantity-bound purchase identity and receipt.
 receipt:=public.kq_warehouse_save_before_condition(p_user_id,p_request_key,
  jsonb_build_object('operation','replacePostHarvest','assetId',p_asset_id,'revision',p_revision,
   'expectedCostCents',total,'expectedCreditCents',p_expected_credit_cents),
  layout.revision,layout.state,jsonb_set(layout.state,'{equipment}',equipment),total)->'receipt';
 IF receipt->'replayed' IS DISTINCT FROM 'false'::jsonb
  OR (receipt->>'chargedCents')::int IS DISTINCT FROM p_expected_cost_cents
  OR (receipt->>'creditUsedCents')::int IS DISTINCT FROM p_expected_credit_cents
 THEN RAISE EXCEPTION 'room_life_price_changed'; END IF;
 SELECT id INTO fresh FROM public.kq_postharvest_assets WHERE user_id=p_user_id AND code=model
  AND purchase_request=p_request_key AND unit_ordinal=1 AND paid_cents=basis AND bound_slot IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION 'room_life_swap_unconfirmed'; END IF;
 tick:=public.kq_room_life_now();
 UPDATE public.kq_postharvest_assets SET parked_at=tick,replaced_by=fresh,bound_slot=NULL
 WHERE user_id=p_user_id AND id=p_asset_id AND bound_slot=slot AND replaced_by IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION 'room_life_machine_unavailable'; END IF;

 after_report:=public.kq_postharvest_life_report(p_user_id,fresh,tick);
 IF after_report IS NULL OR after_report->'operational' IS DISTINCT FROM 'true'::jsonb
  OR (after_report->>'remainingSeconds')::int IS DISTINCT FROM 10512000
  OR (after_report->>'revision')::int IS DISTINCT FROM layout.revision+1
 THEN RAISE EXCEPTION 'room_life_swap_unconfirmed'; END IF;
 after_report:=after_report||jsonb_build_object('replacedAssetId','postharvest:'||p_asset_id::text,
   'paidCents',p_expected_cost_cents,'creditCents',p_expected_credit_cents,'replayed',false,'requestKey',p_request_key);
 INSERT INTO public.kq_room_life_repair_actions(user_id,request_key,expected,expected_cost_cents,asset_id,receipt)
 VALUES(p_user_id,p_request_key,p_revision,p_expected_cost_cents,wanted,after_report);
 RETURN after_report;
END $$;
REVOKE ALL ON FUNCTION public.kq_postharvest_bind_replacement(),
 public.kq_postharvest_replacement_quote(uuid,uuid),
 public.rpc_kq_postharvest_replace(uuid,uuid,int,int,int,uuid)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_postharvest_replace(uuid,uuid,int,int,int,uuid) TO service_role;
COMMIT;
