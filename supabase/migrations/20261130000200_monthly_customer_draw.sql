BEGIN;

ALTER TABLE public.monthly_review_draws ADD COLUMN rules_version TEXT NOT NULL DEFAULT 'avis-v1'
  CHECK (rules_version IN ('avis-v1', 'clients-v2'));
ALTER TABLE public.monthly_review_draws DROP CONSTRAINT monthly_review_draws_check;
ALTER TABLE public.monthly_review_draws ADD CONSTRAINT monthly_draw_purchase_window CHECK (
  period_starts_on = (draw_date - CASE rules_version
    WHEN 'clients-v2' THEN INTERVAL '6 months' ELSE INTERVAL '1 month' END)::DATE
);

CREATE FUNCTION public.monthly_customer_draw_first_date()
RETURNS DATE LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT DATE '2027-01-01';
$$;
REVOKE ALL ON FUNCTION public.monthly_customer_draw_first_date() FROM PUBLIC, anon, authenticated, service_role;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.monthly_review_draw_settings settings
    WHERE settings.singleton AND greatest(settings.first_draw_date, public.monthly_customer_draw_first_date())
      <= date_trunc('month', clock_timestamp() AT TIME ZONE 'Europe/Paris')::DATE
  ) THEN
    RAISE EXCEPTION 'monthly_customer_draw_installation_after_first_close'
      USING HINT = 'Restore verified order and identity history for the first close before enabling the customer draw.';
  END IF;
END;
$$;

-- A recovery run must read order state at midnight, even if an administrator
-- cancels the order before the scheduler comes back online.
CREATE TABLE public.monthly_draw_order_states (
  event_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id TEXT NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  created_at TIMESTAMPTZ NOT NULL,
  paid_at TIMESTAMPTZ,
  customer_id UUID,
  guest_email_key BYTEA,
  total_amount NUMERIC NOT NULL,
  payment_state TEXT NOT NULL,
  order_status TEXT NOT NULL,
  deleted BOOLEAN NOT NULL
);
CREATE INDEX monthly_draw_order_states_at_close
  ON public.monthly_draw_order_states(order_id, recorded_at DESC, event_id DESC);
CREATE INDEX monthly_draw_order_states_paid_window
  ON public.monthly_draw_order_states(paid_at, order_id);
ALTER TABLE public.monthly_draw_order_states ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.monthly_draw_order_states FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.monthly_draw_email_key(p_email TEXT)
RETURNS BYTEA LANGUAGE sql IMMUTABLE STRICT SET search_path = '' AS $$
  SELECT sha256(convert_to(nullif(lower(btrim(p_email)), ''), 'UTF8'));
$$;
REVOKE ALL ON FUNCTION public.monthly_draw_email_key(TEXT) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.monthly_draw_order_owner(p_customer_id UUID, p_legacy_customer_id TEXT)
RETURNS UUID LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT coalesce(p_customer_id, CASE WHEN btrim(p_legacy_customer_id) ~*
    '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN btrim(p_legacy_customer_id)::UUID END);
$$;
REVOKE ALL ON FUNCTION public.monthly_draw_order_owner(UUID, TEXT) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.monthly_draw_record_order_state()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  purchase public.orders;
BEGIN
  purchase := CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
  -- Pending/failed orders never enter the history until a payment is recorded.
  IF purchase.paid_at IS NULL THEN
    IF TG_OP <> 'UPDATE' THEN RETURN NULL; END IF;
    IF OLD.paid_at IS NULL THEN RETURN NULL; END IF;
  END IF;
  IF TG_OP = 'UPDATE' AND ROW(NEW.created_at, NEW.paid_at, NEW.customer_id, NEW.legacy_customer_id,
      NEW.customer_email, NEW.total_amount, NEW.payment_state, NEW.status)
      IS NOT DISTINCT FROM ROW(OLD.created_at, OLD.paid_at, OLD.customer_id, OLD.legacy_customer_id,
      OLD.customer_email, OLD.total_amount, OLD.payment_state, OLD.status) THEN
    RETURN NULL;
  END IF;
  INSERT INTO public.monthly_draw_order_states(order_id, created_at, paid_at, customer_id,
    guest_email_key, total_amount, payment_state, order_status, deleted)
  VALUES (purchase.id, purchase.created_at, purchase.paid_at,
    public.monthly_draw_order_owner(purchase.customer_id, purchase.legacy_customer_id),
    CASE WHEN purchase.customer_id IS NULL AND nullif(btrim(purchase.legacy_customer_id), '') IS NULL
      THEN public.monthly_draw_email_key(purchase.customer_email) END,
    purchase.total_amount, purchase.payment_state::TEXT, purchase.status::TEXT, TG_OP = 'DELETE');
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.monthly_draw_record_order_state() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER monthly_draw_record_order_state
AFTER INSERT OR UPDATE OR DELETE ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.monthly_draw_record_order_state();

-- Before the migration we have the current status and no reliable time of
-- historical status changes. The first v2 closing is after this initial state.
INSERT INTO public.monthly_draw_order_states(order_id, created_at, paid_at, customer_id, guest_email_key,
  total_amount, payment_state, order_status, deleted)
SELECT id, created_at, paid_at, public.monthly_draw_order_owner(customer_id, legacy_customer_id),
  CASE WHEN customer_id IS NULL AND nullif(btrim(legacy_customer_id), '') IS NULL
    THEN public.monthly_draw_email_key(customer_email) END,
  total_amount, payment_state::TEXT, status::TEXT, FALSE
FROM public.orders WHERE paid_at IS NOT NULL;

-- A guest email matches only a single account that already held the verified
-- address when the order was placed. A later address transfer cannot qualify.
CREATE TABLE public.monthly_draw_customer_addresses (
  event_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  email_key BYTEA,
  verified_since TIMESTAMPTZ
);
CREATE INDEX monthly_draw_customer_addresses_at_close
  ON public.monthly_draw_customer_addresses(customer_id, recorded_at DESC, event_id DESC);
ALTER TABLE public.monthly_draw_customer_addresses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.monthly_draw_customer_addresses FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.monthly_draw_record_customer_address()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  changed_at TIMESTAMPTZ := clock_timestamp();
  verified_from TIMESTAMPTZ := NEW.email_confirmed_at;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF ROW(NEW.email, NEW.email_confirmed_at, NEW.deleted_at)
      IS NOT DISTINCT FROM ROW(OLD.email, OLD.email_confirmed_at, OLD.deleted_at) THEN
      RETURN NULL;
    END IF;
    -- Some auth providers keep the original confirmation date on email change.
    IF public.monthly_draw_email_key(NEW.email) IS DISTINCT FROM public.monthly_draw_email_key(OLD.email)
      AND verified_from IS NOT NULL THEN
      verified_from := greatest(verified_from, changed_at);
    END IF;
  END IF;
  INSERT INTO public.monthly_draw_customer_addresses(customer_id, recorded_at, email_key, verified_since)
  VALUES (NEW.id, changed_at, CASE WHEN NEW.deleted_at IS NULL AND verified_from IS NOT NULL
    THEN public.monthly_draw_email_key(NEW.email) END, verified_from);
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.monthly_draw_record_customer_address() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER monthly_draw_record_customer_address
AFTER INSERT OR UPDATE OF email, email_confirmed_at, deleted_at ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.monthly_draw_record_customer_address();

-- Auth may carry over the first confirmation date when an email changes.
-- Use the last user update as a conservative bound for an existing address.
INSERT INTO public.monthly_draw_customer_addresses(customer_id, email_key, verified_since)
SELECT id, public.monthly_draw_email_key(email),
  greatest(email_confirmed_at, coalesce(updated_at, clock_timestamp()))
FROM auth.users WHERE deleted_at IS NULL AND email_confirmed_at IS NOT NULL;

CREATE FUNCTION public.monthly_customer_draw_candidates(p_draw_date DATE, p_customer_id UUID DEFAULT NULL)
RETURNS TABLE(customer_id UUID) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH bounds AS (
    SELECT least(p_draw_date::TIMESTAMP AT TIME ZONE 'Europe/Paris', now()) AS ends_at,
      (p_draw_date - INTERVAL '6 months')::TIMESTAMP AT TIME ZONE 'Europe/Paris' AS starts_at
    WHERE extract(day FROM p_draw_date) = 1 AND p_draw_date >= public.monthly_customer_draw_first_date()
  ), order_ids AS (
    SELECT DISTINCT purchase.order_id
    FROM public.monthly_draw_order_states purchase CROSS JOIN bounds
    WHERE purchase.paid_at >= bounds.starts_at AND purchase.paid_at < bounds.ends_at
      AND purchase.recorded_at < bounds.ends_at
  ), eligible_orders AS (
    SELECT purchase.customer_id, purchase.guest_email_key, purchase.created_at
    FROM order_ids CROSS JOIN bounds CROSS JOIN LATERAL (
      SELECT state.* FROM public.monthly_draw_order_states state
      WHERE state.order_id = order_ids.order_id AND state.recorded_at < bounds.ends_at
      ORDER BY state.recorded_at DESC, state.event_id DESC LIMIT 1
    ) purchase
    WHERE purchase.paid_at >= bounds.starts_at AND purchase.paid_at < bounds.ends_at
      AND purchase.created_at < bounds.ends_at AND purchase.payment_state = 'paid'
      AND purchase.order_status <> 'cancelled' AND NOT purchase.deleted AND purchase.total_amount > 0
      AND (SELECT coalesce(sum(refund.amount_cents), 0)
        FROM public.order_refunds refund
        WHERE refund.order_id = purchase.order_id AND refund.refunded_at < bounds.ends_at)
        < round(purchase.total_amount * 100)
  ), address_states AS (
    SELECT DISTINCT ON (address.customer_id) address.customer_id, address.email_key, address.verified_since
    FROM public.monthly_draw_customer_addresses address CROSS JOIN bounds
    WHERE address.recorded_at < bounds.ends_at
    ORDER BY address.customer_id, address.recorded_at DESC, address.event_id DESC
  ), guest_customers AS (
    SELECT (array_agg(address.customer_id))[1] AS customer_id,
      address.email_key, min(address.verified_since) AS verified_since
    FROM address_states address WHERE address.email_key IS NOT NULL
    GROUP BY address.email_key HAVING count(*) = 1
  ), owner_ids AS (
    SELECT purchase.customer_id FROM eligible_orders purchase WHERE purchase.customer_id IS NOT NULL
    UNION
    SELECT guest.customer_id FROM eligible_orders purchase
    JOIN guest_customers guest ON purchase.guest_email_key = guest.email_key
      AND guest.verified_since <= purchase.created_at
    WHERE purchase.customer_id IS NULL
  )
  SELECT owner.customer_id FROM owner_ids owner
  JOIN auth.users active ON active.id = owner.customer_id AND active.deleted_at IS NULL
  WHERE p_customer_id IS NULL OR owner.customer_id = p_customer_id
  ORDER BY owner.customer_id;
$$;
REVOKE ALL ON FUNCTION public.monthly_customer_draw_candidates(DATE, UUID) FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE public.monthly_draw_presentations (
  draw_date DATE NOT NULL REFERENCES public.monthly_review_draws,
  customer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  attempt_id UUID,
  reservation_expires_at TIMESTAMPTZ,
  launched_at TIMESTAMPTZ,
  presented_at TIMESTAMPTZ,
  consulted_at TIMESTAMPTZ,
  PRIMARY KEY (draw_date, customer_id),
  CHECK ((attempt_id IS NULL) = (reservation_expires_at IS NULL)),
  CHECK (launched_at IS NULL OR attempt_id IS NOT NULL),
  CHECK (presented_at IS NULL OR (launched_at IS NOT NULL AND presented_at >= launched_at)
    OR (launched_at IS NULL AND consulted_at IS NOT NULL AND presented_at = consulted_at)),
  CHECK (consulted_at IS NULL OR consulted_at >= presented_at AND presented_at IS NOT NULL)
);
ALTER TABLE public.monthly_draw_presentations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.monthly_draw_presentations FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.monthly_draw_presentation_state(
  p_presentation public.monthly_draw_presentations, p_now TIMESTAMPTZ
)
RETURNS TEXT LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT CASE
    WHEN p_presentation.consulted_at IS NOT NULL THEN 'revealed'
    WHEN p_presentation.presented_at IS NOT NULL THEN 'presented'
    WHEN p_presentation.launched_at IS NOT NULL THEN 'launched'
    WHEN p_presentation.reservation_expires_at > p_now THEN 'reserved'
    ELSE 'unrevealed'
  END;
$$;
REVOKE ALL ON FUNCTION public.monthly_draw_presentation_state(public.monthly_draw_presentations, TIMESTAMPTZ)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.rpc_present_monthly_customer_draw(
  p_customer_id UUID, p_draw_date DATE, p_action TEXT, p_attempt_id UUID DEFAULT NULL
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  current_month DATE := date_trunc('month', now() AT TIME ZONE 'Europe/Paris')::DATE;
  draw public.monthly_review_draws;
  presentation public.monthly_draw_presentations;
  observed_at TIMESTAMPTZ;
  first_launch BOOLEAN := FALSE;
  view_state TEXT;
BEGIN
  IF p_customer_id IS NULL OR p_draw_date IS NULL OR p_draw_date > current_month
    OR (p_draw_date < current_month AND p_action IS DISTINCT FROM 'consult') THEN
    RETURN '{"error":"not-found"}'::JSONB;
  END IF;
  IF p_action IS NULL OR p_action NOT IN ('reserve', 'launch', 'present', 'consult')
    OR (p_action IN ('reserve', 'launch') AND p_attempt_id IS NULL) THEN
    RETURN '{"error":"bad-request"}'::JSONB;
  END IF;
  SELECT * INTO draw FROM public.monthly_review_draws
  WHERE draw_date = p_draw_date AND rules_version = 'clients-v2'
    AND candidates @> jsonb_build_array(jsonb_build_object('customerId', p_customer_id));
  IF NOT FOUND THEN RETURN '{"error":"not-found"}'::JSONB; END IF;

  -- Serialise the first insertion as well as retries by other devices.
  PERFORM pg_advisory_xact_lock(hashtextextended('monthly-draw-presentation:' || p_draw_date::TEXT || ':' || p_customer_id::TEXT, 0));
  observed_at := clock_timestamp();
  SELECT * INTO presentation FROM public.monthly_draw_presentations
  WHERE draw_date = p_draw_date AND customer_id = p_customer_id;

  IF p_draw_date < current_month AND presentation.launched_at IS NULL THEN
    INSERT INTO public.monthly_draw_presentations(draw_date, customer_id, presented_at, consulted_at)
    VALUES (p_draw_date, p_customer_id, observed_at, observed_at)
    ON CONFLICT (draw_date, customer_id) DO UPDATE SET
      presented_at = coalesce(monthly_draw_presentations.presented_at, EXCLUDED.presented_at),
      consulted_at = coalesce(monthly_draw_presentations.consulted_at, EXCLUDED.consulted_at)
    RETURNING * INTO presentation;
  ELSIF p_action = 'reserve' AND presentation.launched_at IS NULL THEN
    IF presentation.reservation_expires_at > observed_at THEN
      IF presentation.attempt_id <> p_attempt_id THEN RETURN '{"error":"busy"}'::JSONB; END IF;
    ELSE
      INSERT INTO public.monthly_draw_presentations(draw_date, customer_id, attempt_id, reservation_expires_at)
      VALUES (p_draw_date, p_customer_id, p_attempt_id, observed_at + INTERVAL '30 seconds')
      ON CONFLICT (draw_date, customer_id) DO UPDATE SET
        attempt_id = EXCLUDED.attempt_id, reservation_expires_at = EXCLUDED.reservation_expires_at
      RETURNING * INTO presentation;
    END IF;
  ELSIF p_action = 'launch' AND presentation.launched_at IS NULL THEN
    IF presentation.attempt_id IS DISTINCT FROM p_attempt_id OR presentation.reservation_expires_at <= observed_at THEN
      RETURN '{"error":"busy"}'::JSONB;
    END IF;
    UPDATE public.monthly_draw_presentations SET launched_at = observed_at
    WHERE draw_date = p_draw_date AND customer_id = p_customer_id RETURNING * INTO presentation;
    first_launch := TRUE;
  ELSIF p_action IN ('present', 'consult') THEN
    IF presentation.launched_at IS NULL THEN RETURN '{"error":"busy"}'::JSONB; END IF;
    IF presentation.presented_at IS NULL OR (p_action = 'consult' AND presentation.consulted_at IS NULL) THEN
      UPDATE public.monthly_draw_presentations SET
        presented_at = coalesce(presentation.presented_at, greatest(presentation.launched_at, observed_at)),
        consulted_at = CASE WHEN p_action = 'consult'
          THEN coalesce(presentation.consulted_at, greatest(presentation.launched_at, presentation.presented_at, observed_at)) END
      WHERE draw_date = p_draw_date AND customer_id = p_customer_id RETURNING * INTO presentation;
    END IF;
  END IF;

  view_state := public.monthly_draw_presentation_state(presentation, observed_at);
  RETURN jsonb_build_object('drawDate', p_draw_date, 'state', view_state, 'firstLaunch', first_launch,
    'reservationExpiresAt', CASE WHEN view_state = 'reserved' THEN presentation.reservation_expires_at END,
    'outcome', CASE WHEN presentation.launched_at IS NOT NULL OR presentation.consulted_at IS NOT NULL
      THEN CASE WHEN draw.winner_user_id = p_customer_id THEN 'won' ELSE 'lost' END END);
END;
$$;
REVOKE ALL ON FUNCTION public.rpc_present_monthly_customer_draw(UUID, DATE, TEXT, UUID)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.rpc_present_monthly_customer_draw(UUID, DATE, TEXT, UUID) TO service_role;

CREATE FUNCTION public.monthly_customer_draw_random_index(p_count INTEGER)
RETURNS INTEGER LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  range_size CONSTANT BIGINT := 2147483648;
  limit_value BIGINT;
  sample BIGINT;
BEGIN
  IF p_count IS NULL OR p_count < 1 THEN RAISE EXCEPTION 'invalid_draw_population'; END IF;
  IF p_count = 1 THEN RETURN 0; END IF;
  limit_value := range_size - range_size % p_count;
  LOOP
    -- Both spans divide the entropy source's 48-bit range exactly.
    sample := public.lottery_secure_random_int(0, 32767)::BIGINT * 65536
      + public.lottery_secure_random_int(0, 65535);
    IF sample < limit_value THEN RETURN (sample % p_count)::INTEGER; END IF;
  END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION public.monthly_customer_draw_random_index(INTEGER) FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.rpc_settle_monthly_review_draws()
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  due_date DATE := date_trunc('month', now() AT TIME ZONE 'Europe/Paris')::DATE;
  draw_day DATE;
  period_start DATE;
  version TEXT;
  candidates JSONB;
  participant_count INTEGER;
  selected_index INTEGER;
  winner UUID;
  reward_id UUID;
  settled_count INTEGER := 0;
  awarded_count INTEGER := 0;
  empty_count INTEGER := 0;
  more_due BOOLEAN;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('monthly-review-draws', 0));
  FOR draw_day IN
    SELECT month.day::DATE
    FROM public.monthly_review_draw_settings settings
    CROSS JOIN LATERAL generate_series(settings.first_draw_date::TIMESTAMP,
      due_date::TIMESTAMP, INTERVAL '1 month') AS month(day)
    WHERE settings.singleton AND NOT EXISTS (
      SELECT 1 FROM public.monthly_review_draws previous WHERE previous.draw_date = month.day::DATE
    )
    ORDER BY month.day LIMIT 12
  LOOP
    IF draw_day < public.monthly_customer_draw_first_date() THEN
      version := 'avis-v1';
      period_start := (draw_day - INTERVAL '1 month')::DATE;
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'customerId', candidate.customer_id, 'reviewIds', candidate.review_ids,
        'approvedReviewCount', candidate.approved_review_count
      ) ORDER BY candidate.customer_id), '[]'::JSONB)
      INTO candidates FROM public.monthly_review_draw_candidates(period_start, draw_day) candidate;
    ELSE
      version := 'clients-v2';
      period_start := (draw_day - INTERVAL '6 months')::DATE;
      SELECT coalesce(jsonb_agg(jsonb_build_object('customerId', candidate.customer_id)
        ORDER BY candidate.customer_id), '[]'::JSONB)
      INTO candidates FROM public.monthly_customer_draw_candidates(draw_day) candidate;
    END IF;

    participant_count := jsonb_array_length(candidates);
    selected_index := NULL;
    winner := NULL;
    reward_id := NULL;
    IF participant_count > 0 THEN
      selected_index := CASE WHEN version = 'clients-v2' THEN public.monthly_customer_draw_random_index(participant_count)
        ELSE public.lottery_secure_random_int(0, participant_count - 1) END;
      winner := (candidates->selected_index->>'customerId')::UUID;
      INSERT INTO public.lottery_reward_claims(user_id, reward_snapshot, status, gift_weight_grams, gift_label)
      VALUES (winner, jsonb_build_object(
        'title', CASE WHEN version = 'clients-v2' THEN 'Tirage mensuel des clients : 10 g offerts'
          ELSE 'Tirage mensuel du carnet : 10 g offerts' END,
        'description', '10 g de fleurs CBD à réclamer dans le panier lors d’une commande.',
        'kind', 'gift_weight_grams', 'giftWeightGrams', 10,
        'giftLabel', '10 g de fleurs CBD offerts',
        'customPayload', jsonb_build_object('source', 'monthly_review_draw',
          'drawDate', draw_day, 'checkoutRedeemable', TRUE),
        'deleted', FALSE
      ), 'available', 10, '10 g de fleurs CBD offerts') RETURNING id INTO reward_id;
      awarded_count := awarded_count + 1;
    ELSE
      empty_count := empty_count + 1;
    END IF;

    INSERT INTO public.monthly_review_draws(draw_date, period_starts_on,
      participant_count, candidates, selected_index, winner_user_id, claim_id, rules_version)
    VALUES (draw_day, period_start, participant_count, candidates, selected_index, winner, reward_id, version);
    settled_count := settled_count + 1;
  END LOOP;

  SELECT EXISTS (
    SELECT 1 FROM public.monthly_review_draw_settings settings
    CROSS JOIN LATERAL generate_series(settings.first_draw_date::TIMESTAMP,
      due_date::TIMESTAMP, INTERVAL '1 month') AS month(day)
    WHERE settings.singleton AND NOT EXISTS (
      SELECT 1 FROM public.monthly_review_draws previous WHERE previous.draw_date = month.day::DATE
    )
  ) INTO more_due;
  RETURN jsonb_build_object('settledDraws', settled_count, 'awardedPrizes', awarded_count,
    'emptyDraws', empty_count, 'hasMore', more_due);
END;
$$;

CREATE FUNCTION public.monthly_draw_before_customer_deletion()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  current_month DATE := date_trunc('month', now() AT TIME ZONE 'Europe/Paris')::DATE;
  result JSONB;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.deleted_at IS NOT NULL OR NEW.deleted_at IS NULL THEN RETURN NEW; END IF;
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.monthly_review_draw_settings settings
    CROSS JOIN LATERAL generate_series(greatest(settings.first_draw_date, public.monthly_customer_draw_first_date())::TIMESTAMP,
      current_month::TIMESTAMP, INTERVAL '1 month') AS month(day)
    WHERE settings.singleton AND NOT EXISTS (
      SELECT 1 FROM public.monthly_review_draws draw WHERE draw.draw_date = month.day::DATE
    )
  ) THEN
    -- Preserve the population if deletion races a missed/delayed closing.
    -- The Auth row may already be locked here. Fail promptly if settlement
    -- owns the advisory lock and may need that row to insert the prize.
    IF NOT pg_try_advisory_xact_lock(hashtextextended('monthly-review-draws', 0)) THEN
      RAISE EXCEPTION 'monthly_draw_customer_deletion_retry' USING ERRCODE = '55P03';
    END IF;
    LOOP
      result := public.rpc_settle_monthly_review_draws();
      EXIT WHEN NOT (result->>'hasMore')::BOOLEAN;
    END LOOP;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.monthly_draw_before_customer_deletion() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER monthly_draw_before_customer_deletion
BEFORE DELETE OR UPDATE OF deleted_at ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.monthly_draw_before_customer_deletion();

CREATE OR REPLACE FUNCTION public.rpc_get_monthly_review_draw(p_customer_id UUID DEFAULT NULL)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  current_month DATE := date_trunc('month', now() AT TIME ZONE 'Europe/Paris')::DATE;
  first_draw DATE;
  next_draw DATE;
  period_start DATE;
  review_count INTEGER;
  eligible BOOLEAN;
  version TEXT;
  latest JSONB;
  rewards JSONB;
  history JSONB;
  current_draw public.monthly_review_draws;
  presentation public.monthly_draw_presentations;
  view_state TEXT;
  current_view JSONB;
BEGIN
  SELECT settings.first_draw_date, coalesce((
    SELECT min(month.day::DATE)
    FROM generate_series(settings.first_draw_date::TIMESTAMP, current_month::TIMESTAMP, INTERVAL '1 month') AS month(day)
    WHERE NOT EXISTS (
      SELECT 1 FROM public.monthly_review_draws previous WHERE previous.draw_date = month.day::DATE
    )
  ), greatest(settings.first_draw_date, (current_month + INTERVAL '1 month')::DATE))
  INTO first_draw, next_draw FROM public.monthly_review_draw_settings settings WHERE settings.singleton;
  IF next_draw IS NULL THEN RAISE EXCEPTION 'monthly_review_draw_not_configured'; END IF;

  IF next_draw < public.monthly_customer_draw_first_date() THEN
    version := 'avis-v1';
    period_start := (next_draw - INTERVAL '1 month')::DATE;
    IF p_customer_id IS NOT NULL THEN
      SELECT coalesce((SELECT c.approved_review_count
        FROM public.monthly_review_draw_candidates(period_start, next_draw, p_customer_id) c), 0) INTO review_count;
      eligible := review_count > 0;
    END IF;
  ELSE
    version := 'clients-v2';
    period_start := (next_draw - INTERVAL '6 months')::DATE;
    IF p_customer_id IS NOT NULL THEN
      SELECT EXISTS(SELECT 1 FROM public.monthly_customer_draw_candidates(next_draw, p_customer_id)) INTO eligible;
    END IF;
  END IF;

  IF p_customer_id IS NOT NULL AND current_month >= greatest(first_draw, public.monthly_customer_draw_first_date()) THEN
    SELECT * INTO current_draw FROM public.monthly_review_draws WHERE draw_date = current_month;
    IF NOT FOUND THEN
      view_state := 'pending';
    ELSIF NOT (current_draw.candidates @> jsonb_build_array(jsonb_build_object('customerId', p_customer_id))) THEN
      view_state := 'not-participant';
    ELSE
      SELECT * INTO presentation FROM public.monthly_draw_presentations
      WHERE draw_date = current_month AND customer_id = p_customer_id;
      view_state := public.monthly_draw_presentation_state(presentation, now());
    END IF;
    current_view := jsonb_build_object('drawDate', current_month, 'state', view_state,
      'reservationExpiresAt', CASE WHEN view_state = 'reserved' THEN presentation.reservation_expires_at END,
      'outcome', CASE WHEN presentation.launched_at IS NOT NULL
        THEN CASE WHEN current_draw.winner_user_id = p_customer_id THEN 'won' ELSE 'lost' END END);
  END IF;

  SELECT jsonb_build_object('drawDate', draw.draw_date, 'participantCount', draw.participant_count,
    'viewerWon', coalesce(draw.winner_user_id = p_customer_id AND (
      draw.rules_version = 'avis-v1' OR draw.draw_date < current_month OR presentation.launched_at IS NOT NULL
    ), FALSE))
  INTO latest FROM public.monthly_review_draws draw ORDER BY draw.draw_date DESC LIMIT 1;

  SELECT coalesce(jsonb_agg(jsonb_build_object('claimId', claim.id,
    'drawDate', draw.draw_date, 'status', claim.status,
    'consulted', coalesce(receipt.consulted_at IS NOT NULL OR draw.rules_version = 'avis-v1', FALSE))
    ORDER BY draw.draw_date DESC), '[]'::JSONB)
  INTO rewards
  FROM public.monthly_review_draws draw
  JOIN public.lottery_reward_claims claim ON claim.id = draw.claim_id AND claim.user_id = p_customer_id
  LEFT JOIN public.monthly_draw_presentations receipt ON receipt.draw_date = draw.draw_date AND receipt.customer_id = p_customer_id
  WHERE draw.winner_user_id = p_customer_id
    AND (draw.rules_version = 'avis-v1' OR draw.draw_date < current_month OR presentation.launched_at IS NOT NULL);

  SELECT coalesce(jsonb_agg(jsonb_build_object('drawDate', draw.draw_date, 'rulesVersion', draw.rules_version,
    'outcome', CASE WHEN draw.winner_user_id = p_customer_id THEN 'won' ELSE 'lost' END) ORDER BY draw.draw_date DESC), '[]'::JSONB)
  INTO history FROM public.monthly_review_draws draw
  WHERE p_customer_id IS NOT NULL AND draw.draw_date < current_month
    AND draw.candidates @> jsonb_build_array(jsonb_build_object('customerId', p_customer_id));

  RETURN jsonb_build_object('prizeGrams', 10, 'nextDrawDate', next_draw, 'periodStartsOn', period_start,
    'rulesVersion', version, 'eligible', eligible, 'approvedReviewCount', review_count, 'latestDraw', latest,
    'current', current_view, 'rewards', rewards, 'history', history);
END;
$$;

COMMIT;
