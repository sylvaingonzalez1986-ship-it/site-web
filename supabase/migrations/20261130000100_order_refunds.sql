BEGIN;

-- Confirmed shop refunds, independent of loyalty, inventory and support donations.
-- A manual reconciliation uses the original provider reference and effective instant.
CREATE TABLE public.order_refunds (
  reference text PRIMARY KEY CHECK (length(reference) BETWEEN 1 AND 160),
  order_id text NOT NULL REFERENCES public.orders(id),
  amount_cents bigint NOT NULL CHECK (amount_cents > 0),
  refunded_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX order_refunds_order_date ON public.order_refunds(order_id, refunded_at);
ALTER TABLE public.order_refunds ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.order_refunds FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.rpc_record_order_refund(
  p_order_id text, p_reference text, p_amount_cents bigint, p_refunded_at timestamptz
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  purchase public.orders%ROWTYPE;
  previous public.order_refunds%ROWTYPE;
  refunded bigint;
BEGIN
  SELECT * INTO STRICT purchase FROM public.orders WHERE id = p_order_id FOR UPDATE;
  SELECT * INTO previous FROM public.order_refunds WHERE reference = p_reference;
  IF FOUND THEN
    IF (previous.order_id, previous.amount_cents, previous.refunded_at)
      IS DISTINCT FROM (p_order_id, p_amount_cents, p_refunded_at) THEN
      RAISE EXCEPTION 'order_refund_reference_conflict';
    END IF;
    RETURN;
  END IF;
  IF purchase.payment_state::text <> 'paid' OR p_refunded_at < purchase.created_at
    OR p_refunded_at > clock_timestamp() OR p_amount_cents <= 0 THEN
    RAISE EXCEPTION 'order_refund_invalid';
  END IF;
  SELECT coalesce(sum(amount_cents), 0) INTO refunded FROM public.order_refunds WHERE order_id = p_order_id;
  IF refunded + p_amount_cents > round(purchase.total_amount * 100) THEN
    RAISE EXCEPTION 'order_refund_exceeds_payment';
  END IF;
  INSERT INTO public.order_refunds(reference, order_id, amount_cents, refunded_at)
  VALUES (p_reference, p_order_id, p_amount_cents, p_refunded_at);
END;
$$;
REVOKE ALL ON FUNCTION public.rpc_record_order_refund(text,text,bigint,timestamptz) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.rpc_record_order_refund(text,text,bigint,timestamptz) TO service_role;
COMMIT;
