BEGIN;
SET LOCAL lock_timeout='5s';

-- One current layout version plus one revision per successful service of this
-- physical asset. A read projects the meter only: no enrollment or settlement.
CREATE FUNCTION public.kq_postharvest_life_report(who uuid, asset uuid, tick timestamptz)
RETURNS jsonb LANGUAGE sql STABLE STRICT SET search_path='' AS $$
 SELECT jsonb_build_object(
   'assetId','postharvest:'||a.id::text,
   'revision',w.revision+(SELECT count(*)::int FROM public.kq_postharvest_repairs r
     WHERE r.user_id=who AND r.asset_id=a.id),
   'usedSeconds',life.seconds_used,
   'remainingSeconds',life.limit_seconds-life.seconds_used,
   'usableSeconds',life.limit_seconds,
   'operational',life.failed_at IS NULL,
   'repairCents',public.kq_room_life_repair_price(who,jsonb_build_object('purchaseUnitCents',a.paid_cents)),
   'cashCents',wallet.cash_cents)
 FROM public.kq_postharvest_assets a
 JOIN public.kq_warehouse_layouts w ON w.user_id=a.user_id
 JOIN public.kq_equipment_wallets wallet ON wallet.user_id=a.user_id
 CROSS JOIN LATERAL public.kq_postharvest_life(a.user_id,a.id,tick) life
 WHERE a.user_id=who AND a.id=asset AND a.bound_slot IS NOT NULL AND a.parked_at IS NULL
   AND public.kq_postharvest_placements(w.state)->>a.bound_slot=a.code
   AND EXISTS(SELECT FROM public.kq_room_life_preview_accounts WHERE user_id=who)
$$;

CREATE FUNCTION public.rpc_kq_postharvest_life_read(p_user_id uuid,p_asset_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE report jsonb;
BEGIN
 report:=public.kq_postharvest_life_report(p_user_id,p_asset_id,public.kq_room_life_now());
 IF report IS NULL THEN RAISE EXCEPTION 'room_life_machine_unavailable'; END IF;
 RETURN report;
END $$;

CREATE FUNCTION public.rpc_kq_postharvest_life_repair(p_user_id uuid,p_asset_id uuid,p_revision integer,
 p_expected_cost_cents integer,p_request_key uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 prior public.kq_room_life_repair_actions%ROWTYPE;
 wanted text:='postharvest:'||p_asset_id::text;
 tick timestamptz; report jsonb; cost integer; cash integer; model text;
 posting_key text:='postharvest-repair:'||p_request_key::text;
BEGIN
 IF p_user_id IS NULL OR p_asset_id IS NULL OR p_request_key IS NULL OR p_revision IS NULL OR p_revision<0
  OR p_expected_cost_cents IS NULL OR p_expected_cost_cents NOT BETWEEN 0 AND 715827882
 THEN RAISE EXCEPTION 'room_life_repair_invalid'; END IF;
 IF NOT EXISTS(SELECT FROM public.kq_room_life_preview_accounts WHERE user_id=p_user_id)
 THEN RAISE EXCEPTION 'room_life_preview_disabled'; END IF;
 -- Same lock, receipt namespace and pricing rule as room, light and pump.
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 SELECT * INTO prior FROM public.kq_room_life_repair_actions
  WHERE user_id=p_user_id AND request_key=p_request_key;
 IF FOUND THEN
   IF (prior.asset_id,prior.expected,prior.expected_cost_cents)
     IS DISTINCT FROM (wanted,p_revision,p_expected_cost_cents)
   THEN RAISE EXCEPTION 'room_life_repair_mismatch'; END IF;
   RETURN prior.receipt||'{"replayed":true}'::jsonb;
 END IF;
 -- As in warehouse save, settle before locking wallet then layout. A failed
 -- validation rolls back settlement, the repair event and any ledger writes.
 IF p_expected_cost_cents>0 THEN PERFORM public.kq_business_settle(p_user_id); END IF;
 SELECT cash_cents INTO cash FROM public.kq_equipment_wallets WHERE user_id=p_user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'room_life_machine_unavailable'; END IF;
 PERFORM 1 FROM public.kq_warehouse_layouts WHERE user_id=p_user_id FOR UPDATE;
 SELECT code INTO model FROM public.kq_postharvest_assets
  WHERE user_id=p_user_id AND id=p_asset_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'room_life_machine_unavailable'; END IF;
 tick:=public.kq_room_life_now();
 report:=public.kq_postharvest_life_report(p_user_id,p_asset_id,tick);
 IF report IS NULL THEN RAISE EXCEPTION 'room_life_machine_unavailable'; END IF;
 IF (report->>'revision')::int IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'room_life_state_changed'; END IF;
 IF (report->>'operational')::boolean IS DISTINCT FROM false THEN RAISE EXCEPTION 'room_life_still_operational'; END IF;
 cost:=(report->>'repairCents')::int;
 IF cost IS DISTINCT FROM p_expected_cost_cents THEN RAISE EXCEPTION 'room_life_price_changed'; END IF;
 IF cash<cost THEN RAISE EXCEPTION 'room_life_insufficient_cash'; END IF;

 INSERT INTO public.kq_postharvest_repairs(user_id,asset_id,repaired_at,request_key)
 VALUES(p_user_id,p_asset_id,tick,p_request_key);
 IF cost>0 THEN
   PERFORM public.kq_treasury_initialize(p_user_id);
   IF EXISTS(SELECT FROM public.kq_treasury_journal WHERE user_id=p_user_id AND source_key=posting_key)
   THEN RAISE EXCEPTION 'room_life_repair_mismatch'; END IF;
   UPDATE public.kq_equipment_wallets SET cash_cents=cash_cents-cost,updated_at=now() WHERE user_id=p_user_id;
   PERFORM public.kq_treasury_pair(p_user_id,'maintenance',posting_key,tick,'expense_maintenance','suspense',cost,model);
   UPDATE public.kq_commerce_accounts SET revision=revision+1 WHERE user_id=p_user_id;
 END IF;

 -- Do not acknowledge payment unless the *same* clock and asset project a
 -- fresh six-month meter; no rewriting prior dryer or conservation intervals.
 report:=public.kq_postharvest_life_report(p_user_id,p_asset_id,tick);
 IF report IS NULL OR (report->>'operational')::boolean IS DISTINCT FROM true
  OR (report->>'remainingSeconds')::int IS DISTINCT FROM 2628000
  OR (report->>'cashCents')::int IS DISTINCT FROM cash-cost
  OR (report->>'revision')::int IS DISTINCT FROM p_revision+1
 THEN RAISE EXCEPTION 'room_life_repair_unconfirmed'; END IF;
 report:=report||jsonb_build_object('paidCents',cost,'replayed',false,'requestKey',p_request_key);
 INSERT INTO public.kq_room_life_repair_actions(user_id,request_key,expected,expected_cost_cents,asset_id,receipt)
 VALUES(p_user_id,p_request_key,p_revision,cost,wanted,report);
 RETURN report;
END $$;

REVOKE ALL ON FUNCTION public.kq_postharvest_life_report(uuid,uuid,timestamptz),
 public.rpc_kq_postharvest_life_read(uuid,uuid),
 public.rpc_kq_postharvest_life_repair(uuid,uuid,integer,integer,uuid)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_postharvest_life_read(uuid,uuid),
 public.rpc_kq_postharvest_life_repair(uuid,uuid,integer,integer,uuid) TO service_role;
COMMIT;
