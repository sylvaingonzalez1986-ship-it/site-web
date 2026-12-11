BEGIN;
SET LOCAL lock_timeout='5s';

-- These cycle limits are repair-economy parameters, not hardware lifetimes.
-- Existing kits keep their installed equipment. Their counters start at zero;
-- recipes, timings and preserved batches are not rewritten.
ALTER TABLE public.kq_tco_machines
 ADD COLUMN part_spares jsonb NOT NULL DEFAULT '{}'::jsonb CHECK(jsonb_typeof(part_spares)='object'),
 ADD COLUMN part_cycles jsonb NOT NULL DEFAULT '{}'::jsonb CHECK(jsonb_typeof(part_cycles)='object');

CREATE FUNCTION public.kq_tco_service_catalog()
RETURNS TABLE(code text, slot text, name text, spec text, source_id int, variant_id int, price int, cycle_limit int)
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 VALUES
 ('aco-9602','pump','Pompe Hailea ACO-9602','432 L/h d’air (nominal)',840,2956,2290,30),
 ('hailea-100x10','diffuser','Diffuseur Hailea Air Stone','100 × 10 mm',835,2937,790,12),
 ('filter-400-10x23','filter','Filtre Terralba 400 µm','10 × 23 cm',853,2998,990,8)
$$;

CREATE FUNCTION public.kq_tco_service_parts(p_owner uuid) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_agg(jsonb_build_object('code',d.code,'slot',d.slot,'name',d.name,'spec',d.spec,
  'sourceId',d.source_id,'variantId',d.variant_id,'priceCents',d.price,'cycleLimit',d.cycle_limit,
  'cyclesLeft',greatest(0,d.cycle_limit-coalesce((m.part_cycles->>d.slot)::int,0)),
  'spares',coalesce((m.part_spares->>d.code)::int,0))
  ORDER BY CASE d.slot WHEN 'pump' THEN 1 WHEN 'diffuser' THEN 2 ELSE 4 END)
 FROM public.kq_tco_machines m CROSS JOIN public.kq_tco_service_catalog() d WHERE m.user_id=p_owner
$$;

ALTER FUNCTION public.rpc_kq_tco(uuid,uuid,jsonb) RENAME TO kq_tco_before_parts;
CREATE FUNCTION public.rpc_kq_tco(p_user_id uuid,p_request_key uuid DEFAULT NULL,p_command jsonb DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE act text:=p_command->>'action'; key text:=p_command->>'code'; redo boolean:=false;
 receipt public.kq_tco_receipts%ROWTYPE; machine public.kq_tco_machines%ROWTYPE;
 part record; next_state jsonb; result jsonb; spare int; cash bigint; sampled_at timestamptz;
BEGIN
 IF p_user_id IS NULL THEN RAISE EXCEPTION 'kq_tco_invalid'; END IF;
 IF p_request_key IS NOT NULL THEN
  PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
  SELECT * INTO receipt FROM public.kq_tco_receipts WHERE user_id=p_user_id AND id=p_request_key;
  redo:=FOUND;
  IF redo AND receipt.command IS DISTINCT FROM p_command THEN RAISE EXCEPTION 'kq_tco_replay'; END IF;
 END IF;
 IF act IN ('buy-part','replace-part') THEN
  IF p_request_key IS NULL OR jsonb_typeof(p_command) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'kq_tco_invalid'; END IF;
  IF NOT redo THEN
   SELECT * INTO part FROM public.kq_tco_service_catalog() WHERE code=key;
   IF NOT FOUND THEN RAISE EXCEPTION 'kq_tco_part_unknown'; END IF;
   SELECT * INTO machine FROM public.kq_tco_machines WHERE user_id=p_user_id FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION 'kq_tco_missing'; END IF;
   sampled_at:=clock_timestamp();
   spare:=coalesce((machine.part_spares->>key)::int,0);
   IF act='buy-part' THEN
    IF p_command - ARRAY['action','code','expectedCents'] <> '{}'::jsonb
     OR p_command->'expectedCents' IS DISTINCT FROM to_jsonb(part.price) THEN RAISE EXCEPTION 'kq_tco_quote'; END IF;
    IF spare>=8 THEN RAISE EXCEPTION 'kq_tco_part_limit'; END IF;
    SELECT cash_cents INTO cash FROM public.kq_equipment_wallets WHERE user_id=p_user_id FOR UPDATE;
    IF cash<part.price THEN RAISE EXCEPTION 'kq_tco_cash'; END IF;
    PERFORM public.kq_treasury_initialize(p_user_id);
    UPDATE public.kq_equipment_wallets SET cash_cents=cash_cents-part.price,updated_at=sampled_at WHERE user_id=p_user_id;
    UPDATE public.kq_tco_machines SET part_spares=jsonb_set(part_spares,ARRAY[key],to_jsonb(spare+1))
     WHERE user_id=p_user_id;
    PERFORM public.kq_treasury_pair(p_user_id,'tco-maintenance','warehouse-tco-part:'||p_request_key::text,
     sampled_at,'expense_other','suspense',part.price,part.name);
   ELSE
    IF p_command - ARRAY['action','code'] <> '{}'::jsonb THEN RAISE EXCEPTION 'kq_tco_invalid'; END IF;
    IF NOT machine.installed THEN RAISE EXCEPTION 'kq_tco_missing'; END IF;
    IF spare<=0 THEN RAISE EXCEPTION 'kq_tco_part_stock'; END IF;
    IF EXISTS(SELECT 1 FROM public.kq_tco_batches b WHERE b.user_id=p_user_id
      AND (b.ready_at>sampled_at OR (b.use_by>sampled_at AND b.claimed_at IS NULL))) THEN RAISE EXCEPTION 'kq_tco_busy'; END IF;
    IF coalesce((machine.part_cycles->>part.slot)::int,0)<part.cycle_limit THEN RAISE EXCEPTION 'kq_tco_part_not_due'; END IF;
    UPDATE public.kq_tco_machines SET part_spares=jsonb_set(part_spares,ARRAY[key],to_jsonb(spare-1)),
     part_cycles=jsonb_set(part_cycles,ARRAY[part.slot],'0'::jsonb) WHERE user_id=p_user_id;
   END IF;
   result:=jsonb_build_object('action',act,'code',key);
   INSERT INTO public.kq_tco_receipts VALUES(p_user_id,p_request_key,p_command,result,sampled_at);
  ELSE result:=receipt.result; END IF;
  -- Read through the existing pipeline so floor, recipe and historical stock
  -- projections remain identical for maintenance and ordinary requests.
  next_state:=public.kq_tco_before_parts(p_user_id);
  next_state:=jsonb_set(next_state,'{result}',result);
 ELSE
  IF act='brew' AND NOT redo AND EXISTS (
   SELECT 1 FROM public.kq_tco_machines m CROSS JOIN public.kq_tco_service_catalog() d
   WHERE m.user_id=p_user_id AND coalesce((m.part_cycles->>d.slot)::int,0)>=d.cycle_limit
  ) THEN RAISE EXCEPTION 'kq_tco_part_worn'; END IF;
  next_state:=public.kq_tco_before_parts(p_user_id,p_request_key,p_command);
  IF NOT redo AND act='brew' AND next_state#>>'{result,action}'='brew' THEN
   UPDATE public.kq_tco_machines m SET part_cycles=(
    SELECT jsonb_object_agg(d.slot,coalesce((m.part_cycles->>d.slot)::int,0)+1)
    FROM public.kq_tco_service_catalog() d) WHERE m.user_id=p_user_id;
  END IF;
 END IF;
 IF next_state IS NULL THEN RETURN NULL; END IF;
 RETURN next_state||jsonb_build_object('serviceParts',coalesce(public.kq_tco_service_parts(p_user_id),'[]'::jsonb));
END $$;

REVOKE ALL ON FUNCTION public.kq_tco_service_catalog(),public.kq_tco_service_parts(uuid),public.kq_tco_before_parts(uuid,uuid,jsonb),
 public.rpc_kq_tco(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_tco(uuid,uuid,jsonb) TO service_role;
COMMIT;
