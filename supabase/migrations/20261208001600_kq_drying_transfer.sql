BEGIN;
SET LOCAL lock_timeout='5s';

-- Only new manual harvests with the contextual drying snapshot opt in.
-- Do not remove stock rows or restart historical affinage.
CREATE FUNCTION public.kq_drying_requires_transfer(p_state jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT COALESCE($1#>'{cultureCycle,dryingClimate,version}'='2'::jsonb
  AND jsonb_typeof($1#>'{cultureCycle,dryingReadyAt}')='string'
  AND jsonb_typeof($1->'campaign') IS DISTINCT FROM 'object'
  AND ($1->>'harvestGrams')::numeric>0,false)
$$;

CREATE OR REPLACE FUNCTION public.kq_storage_after_harvest() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.kq_runs r WHERE r.id=NEW.run_id
   AND public.kq_drying_requires_transfer(r.state))
 THEN PERFORM public.kq_storage_create_lot(NEW.id); END IF;
 RETURN NEW;
END $$;

CREATE FUNCTION public.kq_drying_pending_transfers(p_owner uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT COALESCE(jsonb_agg(jsonb_build_object('flowerId',f.id,'varietyName',f.variety_name,
  'units',public.kq_storage_harvest_units(f.id),'readyAt',r.state#>>'{cultureCycle,dryingReadyAt}')
  ORDER BY f.created_at,f.id),'[]'::jsonb)
 FROM public.kq_flowers f JOIN public.kq_runs r ON r.id=f.run_id
 WHERE f.owner_id=$1 AND f.status::text='available' AND public.kq_drying_requires_transfer(r.state)
  AND NOT EXISTS(SELECT 1 FROM public.kq_storage_lots s WHERE s.flower_id=f.id)
$$;

CREATE FUNCTION public.rpc_kq_transfer_dried_lot(p_user_id uuid,p_flower_id uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE flower public.kq_flowers%ROWTYPE; lot public.kq_storage_lots%ROWTYPE;
 source jsonb; receipt jsonb; mass integer; assigned numeric; available numeric;
BEGIN
 -- Match the verdict path's flower → equipment → stock lock order.
 SELECT * INTO flower FROM public.kq_flowers WHERE id=p_flower_id AND owner_id=p_user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'drying_transfer_unavailable'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 SELECT * INTO lot FROM public.kq_storage_lots WHERE flower_id=p_flower_id AND user_id=p_user_id;
 IF FOUND THEN
  IF lot.state ? 'dryingTransfer' THEN RETURN lot.state->'dryingTransfer'; END IF;
  RAISE EXCEPTION 'drying_transfer_unavailable';
 END IF;
 SELECT r.state INTO source FROM public.kq_runs r WHERE r.id=flower.run_id AND r.user_id=p_user_id;
 IF flower.status::text<>'available' OR NOT public.kq_drying_requires_transfer(source)
 THEN RAISE EXCEPTION 'drying_transfer_unavailable'; END IF;
 IF (source#>>'{cultureCycle,dryingReadyAt}')::timestamptz>now()
 THEN RAISE EXCEPTION 'drying_transfer_not_ready'; END IF;
 mass:=public.kq_storage_harvest_units(p_flower_id);
 available:=public.kq_warehouse_storage_capacity_units(p_user_id)
  -public.kq_warehouse_reserved_storage_units(p_user_id)-public.kq_warehouse_packed_stock_units(p_user_id);
 IF mass IS NULL OR mass<=0 THEN RAISE EXCEPTION 'drying_transfer_unavailable'; END IF;
 IF available<mass THEN RAISE EXCEPTION 'drying_transfer_no_space'; END IF;

 PERFORM public.kq_storage_create_lot(p_flower_id);
 SELECT * INTO lot FROM public.kq_storage_lots WHERE flower_id=p_flower_id AND user_id=p_user_id;
 IF NOT FOUND OR lot.original_units<>mass THEN RAISE EXCEPTION 'drying_transfer_unavailable'; END IF;
 SELECT COALESCE(sum((a->>'storedUnits')::integer),0) INTO assigned
  FROM jsonb_array_elements(lot.state#>'{capacity,allocations}') a;
 -- A failed allocation rolls back the lot, the timer and any allocation.
 IF assigned<>mass THEN RAISE EXCEPTION 'drying_transfer_no_space'; END IF;
 receipt:=jsonb_build_object('flowerId',p_flower_id,'units',mass,
  'transferredAt',lot.state->'curingStartedAt');
 UPDATE public.kq_storage_lots SET state=state||jsonb_build_object('dryingTransfer',receipt)
 WHERE flower_id=p_flower_id AND user_id=p_user_id;
 RETURN receipt;
END $$;

DO $migration$
DECLARE body text; anchor text;
BEGIN
 body:=pg_get_functiondef('public.rpc_kq_warehouse_storage_state(uuid)'::regprocedure);
 anchor:=$s$|| jsonb_build_object('businessStartedAt', business_origin)$s$;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'drying_snapshot_anchor_changed'; END IF;
 EXECUTE replace(body,anchor,$s$|| jsonb_build_object('businessStartedAt', business_origin,
  'dryingTransfers',public.kq_drying_pending_transfers(p_user_id))$s$);
END
$migration$;

REVOKE ALL ON FUNCTION public.kq_storage_after_harvest(),public.kq_drying_requires_transfer(jsonb),
 public.kq_drying_pending_transfers(uuid),public.rpc_kq_transfer_dried_lot(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_transfer_dried_lot(uuid,uuid) TO service_role;
COMMIT;
