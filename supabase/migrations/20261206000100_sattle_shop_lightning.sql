-- Keep the existing Bitcoin payment locks, cart idempotency, inventory and
-- reward effects. Record the network provider separately from the legacy
-- shop payment-method identifier used by existing order screens.
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS bitcoin_network TEXT
  NOT NULL DEFAULT 'swiss_bitcoin_pay' CHECK (bitcoin_network IN ('swiss_bitcoin_pay','sattle'));
ALTER TABLE public.swiss_bitcoin_payment_attempts ADD COLUMN IF NOT EXISTS bitcoin_network TEXT
  NOT NULL DEFAULT 'swiss_bitcoin_pay' CHECK (bitcoin_network IN ('swiss_bitcoin_pay','sattle'));
ALTER TABLE public.swiss_bitcoin_payment_attempts ADD COLUMN IF NOT EXISTS sattle_invoice JSONB;
CREATE UNIQUE INDEX IF NOT EXISTS sattle_payment_hash_once
  ON public.swiss_bitcoin_payment_attempts ((sattle_invoice->>'paymentHash'))
  WHERE bitcoin_network = 'sattle' AND sattle_invoice IS NOT NULL;

CREATE OR REPLACE FUNCTION public.rpc_create_sattle_shop_order(
  p_order JSONB, p_items JSONB, p_promo JSONB, p_attempt_id UUID, p_reward_claim_id UUID
)
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE old_state TEXT; order_key TEXT;
BEGIN
  SELECT state INTO old_state FROM public.checkout_attempts WHERE attempt_id = p_attempt_id FOR UPDATE;
  order_key := public.rpc_create_swiss_bitcoin_order(p_order,p_items,p_promo,p_attempt_id,p_reward_claim_id);
  IF old_state = 'creating' THEN
    UPDATE public.orders SET bitcoin_network = 'sattle' WHERE id = order_key;
  END IF;
  RETURN order_key;
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_begin_shop_bitcoin_payment(p_order_id TEXT, p_retry BOOLEAN)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE network TEXT; result JSONB;
BEGIN
  SELECT bitcoin_network INTO network FROM public.orders WHERE id = p_order_id FOR UPDATE;
  result := public.rpc_begin_swiss_bitcoin_payment(p_order_id,p_retry);
  IF result->>'action' = 'create' THEN
    UPDATE public.swiss_bitcoin_payment_attempts SET bitcoin_network = network
      WHERE id = (result->>'attempt_id')::UUID;
  END IF;
  RETURN result || jsonb_build_object('network',network);
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_attach_sattle_shop_invoice(p_attempt_id UUID,p_invoice JSONB)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE attempt public.swiss_bitcoin_payment_attempts%ROWTYPE; purchase public.orders%ROWTYPE; expiry TIMESTAMPTZ;
BEGIN
  SELECT o.* INTO purchase FROM public.orders o JOIN public.swiss_bitcoin_payment_attempts a
    ON a.order_id = o.id WHERE a.id = p_attempt_id FOR UPDATE OF o;
  IF NOT FOUND OR purchase.bitcoin_network <> 'sattle' THEN RETURN FALSE; END IF;
  SELECT * INTO attempt FROM public.swiss_bitcoin_payment_attempts WHERE id = p_attempt_id FOR UPDATE;
  IF attempt.bitcoin_network <> 'sattle' THEN RETURN FALSE; END IF;
  IF attempt.sattle_invoice IS NOT NULL THEN RETURN attempt.sattle_invoice = p_invoice; END IF;
  IF attempt.state NOT IN ('creating','unknown') OR p_invoice IS NULL
    OR (p_invoice->>'ref') IS DISTINCT FROM attempt.id::TEXT
    OR (p_invoice#>>'{fiat,minor}') IS DISTINCT FROM attempt.expected_eur_minor::TEXT
    OR (p_invoice#>>'{fiat,currency}') IS DISTINCT FROM 'EUR'
    OR (p_invoice#>>'{fiat,digits}') IS DISTINCT FROM '2'
    OR (p_invoice->'onchainAddress') IS DISTINCT FROM 'null'::JSONB
    OR NOT COALESCE(p_invoice->>'paymentHash' ~ '^[0-9a-f]{64}$',FALSE)
    OR NOT COALESCE(p_invoice->>'bolt11' ~ '^lnbc[0-9]',FALSE)
    OR NOT COALESCE(p_invoice->>'sats' ~ '^[1-9][0-9]{0,15}$',FALSE)
    OR NOT COALESCE(p_invoice->>'expiresAt' ~ '^[0-9]{10}$',FALSE)
    OR NOT COALESCE(p_invoice->>'createdAt' ~ '^[0-9]{10}$',FALSE)
    THEN RETURN FALSE; END IF;
  expiry := to_timestamp((p_invoice->>'expiresAt')::BIGINT);
  IF expiry <= to_timestamp((p_invoice->>'createdAt')::BIGINT)
    OR expiry > to_timestamp((p_invoice->>'createdAt')::BIGINT) + interval '10 minutes'
    OR expiry > now() + interval '11 minutes' THEN RETURN FALSE; END IF;
  UPDATE public.swiss_bitcoin_payment_attempts SET sattle_invoice=p_invoice,
    invoice_id=id, checkout_url=NULL, expires_at=expiry, state='pending',issue=NULL,next_check_at=now()
    WHERE id=attempt.id;
  RETURN TRUE;
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_observe_sattle_shop_invoice(
  p_attempt_id UUID,p_state TEXT,p_preimage TEXT,p_issue TEXT DEFAULT NULL
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE attempt public.swiss_bitcoin_payment_attempts%ROWTYPE; purchase public.orders%ROWTYPE;
  observed TIMESTAMPTZ := clock_timestamp(); payment_hash TEXT;
BEGIN
  SELECT o.* INTO purchase FROM public.orders o JOIN public.swiss_bitcoin_payment_attempts a
    ON a.order_id=o.id WHERE a.id=p_attempt_id FOR UPDATE OF o;
  IF NOT FOUND OR purchase.bitcoin_network <> 'sattle' THEN RAISE EXCEPTION 'sattle_order_mismatch'; END IF;
  SELECT * INTO attempt FROM public.swiss_bitcoin_payment_attempts WHERE id=p_attempt_id FOR UPDATE;
  IF attempt.bitcoin_network <> 'sattle' OR attempt.sattle_invoice IS NULL OR attempt.invoice_id <> attempt.id
    OR p_state IS NULL OR p_state NOT IN ('pending','expired','paid','review')
    THEN RAISE EXCEPTION 'sattle_attempt_mismatch'; END IF;
  IF p_state = 'paid' THEN
    IF p_preimage IS NULL OR NOT (p_preimage ~ '^[0-9a-f]{64}$') THEN RAISE EXCEPTION 'sattle_proof_mismatch'; END IF;
    payment_hash := encode(sha256(decode(p_preimage,'hex')),'hex');
    IF payment_hash IS DISTINCT FROM attempt.sattle_invoice->>'paymentHash'
      THEN RAISE EXCEPTION 'sattle_proof_mismatch'; END IF;
  END IF;
  -- LUD-21 proves settlement but gives no timestamp. A proof observed before
  -- expiry is sufficient; a first proof observed later goes to human review.
  IF p_state = 'paid' AND attempt.state <> 'paid' AND observed > attempt.expires_at THEN
    p_state := 'review'; p_issue := 'sattle_settlement_time_unverified';
  END IF;
  RETURN public.rpc_observe_swiss_bitcoin_payment(
    p_attempt_id, attempt.id, p_state, attempt.expected_eur_minor, 'EUR',
    CASE WHEN p_state='paid' THEN 'proof_observed' ELSE p_state END,
    CASE WHEN p_state='paid' THEN observed ELSE NULL END,
    CASE WHEN payment_hash IS NOT NULL THEN (attempt.sattle_invoice->>'sats')::BIGINT ELSE NULL END,
    payment_hash,attempt.expires_at,p_issue
  );
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_create_sattle_shop_order(JSONB,JSONB,JSONB,UUID,UUID),
  public.rpc_begin_shop_bitcoin_payment(TEXT,BOOLEAN), public.rpc_attach_sattle_shop_invoice(UUID,JSONB),
  public.rpc_observe_sattle_shop_invoice(UUID,TEXT,TEXT,TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.rpc_create_sattle_shop_order(JSONB,JSONB,JSONB,UUID,UUID),
  public.rpc_begin_shop_bitcoin_payment(TEXT,BOOLEAN), public.rpc_attach_sattle_shop_invoice(UUID,JSONB),
  public.rpc_observe_sattle_shop_invoice(UUID,TEXT,TEXT,TEXT) TO service_role;
