BEGIN;

-- Candidate durations from private V7 recipe, not calibrated for all players.
-- The gate enables scheduling of new orders only. An existing paid order still
-- completes if the gate is disabled or the player returns after its deadline.
ALTER TABLE public.kq_commerce_v7_pilots
 ADD COLUMN commerce_work_orders BOOLEAN NOT NULL DEFAULT false;
REVOKE ALL ON TABLE public.kq_commerce_v7_pilots FROM PUBLIC,anon,authenticated,service_role;

-- A separate bounded rollout decision can open either feature for future
-- purchases. No row is inserted here: the default remains off. Pilot rows
-- take precedence as explicit overrides; disabling a gate never cancels work.
CREATE TABLE public.kq_commerce_v7_policy (
 singleton BOOLEAN PRIMARY KEY DEFAULT true CHECK(singleton),
 named_shop_recontact BOOLEAN NOT NULL DEFAULT false,
 commerce_work_orders BOOLEAN NOT NULL DEFAULT false
);
ALTER TABLE public.kq_commerce_v7_policy ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_commerce_v7_policy FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.kq_named_shop_recontact_enabled(p_user UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 SELECT COALESCE((SELECT named_shop_recontact FROM public.kq_commerce_v7_pilots WHERE user_id=p_user),
  (SELECT named_shop_recontact FROM public.kq_commerce_v7_policy WHERE singleton),false)
$$;
REVOKE ALL ON FUNCTION public.kq_named_shop_recontact_enabled(UUID) FROM PUBLIC,anon,authenticated,service_role;

CREATE TABLE public.kq_online_work_orders (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id UUID NOT NULL REFERENCES public.kq_online_accounts(user_id) ON DELETE CASCADE,
 kind TEXT NOT NULL CHECK(kind IN ('pack','studio','merch')),
 listing_id UUID REFERENCES public.kq_online_listings(id) ON DELETE CASCADE,
 target TEXT,
 quantity INTEGER,
 level INTEGER,
 started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 duration_seconds INTEGER NOT NULL CHECK(duration_seconds>0),
 completed_at TIMESTAMPTZ,
 CHECK(CASE kind
  WHEN 'pack' THEN listing_id IS NOT NULL AND target IS NULL AND quantity IS NOT NULL AND quantity BETWEEN 1 AND 100000 AND level IS NULL
  WHEN 'studio' THEN listing_id IS NULL AND target IS NOT NULL AND target IN ('photography','branding','editorial') AND quantity IS NULL AND level IS NOT NULL AND level BETWEEN 1 AND 3
  WHEN 'merch' THEN listing_id IS NULL AND target IS NOT NULL AND target IN ('stickers','poster','tote','tshirt','mug','cap') AND quantity IS NOT NULL AND quantity BETWEEN 1 AND 500 AND level IS NULL END)
);
ALTER TABLE public.kq_online_work_orders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_online_work_orders FROM PUBLIC,anon,authenticated,service_role;
CREATE INDEX kq_online_work_pending ON public.kq_online_work_orders(user_id,started_at,id) WHERE completed_at IS NULL;
CREATE UNIQUE INDEX kq_online_work_pack ON public.kq_online_work_orders(listing_id) WHERE kind='pack' AND completed_at IS NULL;
CREATE UNIQUE INDEX kq_online_work_studio ON public.kq_online_work_orders(user_id,target) WHERE kind='studio' AND completed_at IS NULL;

CREATE FUNCTION public.kq_online_work_enabled(p_user UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 SELECT COALESCE((SELECT commerce_work_orders FROM public.kq_commerce_v7_pilots WHERE user_id=p_user),
  (SELECT commerce_work_orders FROM public.kq_commerce_v7_policy WHERE singleton),false)
$$;

CREATE FUNCTION public.kq_online_work_next(p_user UUID) RETURNS TIMESTAMPTZ
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 SELECT min(public.kq_game_elapsed_deadline(started_at,duration_seconds,public.rpc_kq_game_clock_cutover()))
 FROM public.kq_online_work_orders WHERE user_id=p_user AND completed_at IS NULL
$$;

CREATE FUNCTION public.kq_online_work_snapshot(p_user UUID) RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 SELECT COALESCE(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',id,'kind',kind,'listingId',listing_id,
  'target',target,'quantity',quantity,'level',level,'startedAt',started_at,
  'readyAt',public.kq_game_elapsed_deadline(started_at,duration_seconds,public.rpc_kq_game_clock_cutover()))) ORDER BY started_at,id),'[]'::JSONB)
 FROM public.kq_online_work_orders WHERE user_id=p_user AND completed_at IS NULL
$$;

CREATE FUNCTION public.kq_online_merch_pending(p_user UUID,p_target TEXT) RETURNS INTEGER
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 SELECT COALESCE(sum(quantity),0)::INTEGER FROM public.kq_online_work_orders
 WHERE user_id=p_user AND kind='merch' AND target=p_target AND completed_at IS NULL
$$;

-- Runs inside the existing chronological stock/finance settlement mutex.
-- No funds are transferred here: reservations and debits happened atomically
-- in the original command, and only the delivery of already-paid work is due.
CREATE FUNCTION public.kq_online_work_complete(p_user UUID,p_at TIMESTAMPTZ) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE item public.kq_online_work_orders%ROWTYPE; due TIMESTAMPTZ; changed BOOLEAN:=false;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user::TEXT,0));
 FOR item IN SELECT * FROM public.kq_online_work_orders w
  WHERE w.user_id=p_user AND w.completed_at IS NULL
   AND public.kq_game_elapsed_deadline(w.started_at,w.duration_seconds,public.rpc_kq_game_clock_cutover())<=p_at
  ORDER BY public.kq_game_elapsed_deadline(w.started_at,w.duration_seconds,public.rpc_kq_game_clock_cutover()),w.id
  FOR UPDATE LOOP
  due:=public.kq_game_elapsed_deadline(item.started_at,item.duration_seconds,public.rpc_kq_game_clock_cutover());
  IF item.kind='pack' THEN
   UPDATE public.kq_online_listings SET status='active',order_progress=0,changed_at=due,revision=revision+1
    WHERE id=item.listing_id AND user_id=p_user AND status='paused' AND remaining_packets>0;
  ELSIF item.kind='studio' THEN
   UPDATE public.kq_online_accounts SET
    studio_photography_level=CASE WHEN item.target='photography' THEN GREATEST(studio_photography_level,item.level) ELSE studio_photography_level END,
    studio_branding_level=CASE WHEN item.target='branding' THEN GREATEST(studio_branding_level,item.level) ELSE studio_branding_level END,
    studio_editorial_level=CASE WHEN item.target='editorial' THEN GREATEST(studio_editorial_level,item.level) ELSE studio_editorial_level END,
    photography=photography OR item.target='photography',branding=branding OR item.target='branding' WHERE user_id=p_user;
  ELSIF item.kind='merch' THEN
   UPDATE public.kq_online_merch_inventory SET quantity=quantity+item.quantity,changed_at=due
    WHERE user_id=p_user AND code=item.target;
   IF NOT FOUND THEN RAISE EXCEPTION 'online_work_inventory_missing'; END IF;
  END IF;
  UPDATE public.kq_online_work_orders SET completed_at=due WHERE id=item.id;
  changed:=true;
 END LOOP;
 IF changed THEN
  UPDATE public.kq_online_accounts SET revision=revision+1 WHERE user_id=p_user;
  UPDATE public.kq_commerce_accounts SET revision=revision+1 WHERE user_id=p_user;
 END IF;
END $$;

CREATE FUNCTION pg_temp.kq_commerce_work_patch(target REGPROCEDURE,anchor TEXT,replacement TEXT) RETURNS VOID
LANGUAGE plpgsql AS $$
DECLARE definition TEXT:=pg_get_functiondef(target);
BEGIN
 IF (length(definition)-length(replace(definition,anchor,'')))/length(anchor)<>1
 THEN RAISE EXCEPTION 'commerce_work_anchor_changed: %: %',target,anchor; END IF;
 EXECUTE replace(definition,anchor,replacement);
END $$;

-- Existing work/purchase RPC performs all prerequisite, quantity, ownership,
-- storage, replay and funds validation. Only new pilot orders are delayed.
SELECT pg_temp.kq_commerce_work_patch('public.kq_work_inner_online_command(uuid,text,jsonb,uuid)',
 $old$  PERFORM public.kq_storage_allocate(s.flower_id);
  result:=jsonb_build_object('listingId',listing,'packets',qty,'packagingCostCents',amount);$old$,
 $new$  PERFORM public.kq_storage_allocate(s.flower_id);
  result:=jsonb_build_object('listingId',listing,'packets',qty,'packagingCostCents',amount);
  IF public.kq_online_work_enabled(p_user_id) THEN
   UPDATE public.kq_online_listings SET status='paused' WHERE id=listing;
   INSERT INTO public.kq_online_work_orders(user_id,kind,listing_id,quantity,duration_seconds)
    VALUES(p_user_id,'pack',listing,qty,300+50*qty);
   result:=result||jsonb_build_object('readyAt',public.kq_game_elapsed_deadline(now(),300+50*qty,public.rpc_kq_game_clock_cutover()));
  END IF;$new$);
SELECT pg_temp.kq_commerce_work_patch('public.kq_work_inner_online_command(uuid,text,jsonb,uuid)',
 $old$  IF l.remaining_packets=0 THEN RAISE EXCEPTION 'online_listing_inactive'; END IF;$old$,
 $new$  IF l.remaining_packets=0 THEN RAISE EXCEPTION 'online_listing_inactive'; END IF;
  IF EXISTS(SELECT 1 FROM public.kq_online_work_orders w WHERE w.user_id=p_user_id AND w.listing_id=l.id AND w.completed_at IS NULL)
   THEN RAISE EXCEPTION 'online_work_pending'; END IF;$new$);

SELECT pg_temp.kq_commerce_work_patch('public.kq_online_studio_command(uuid,text,jsonb)',
 $old$  IF level<>current_level+1 THEN RAISE EXCEPTION 'online_studio_sequence'; END IF;$old$,
 $new$  IF level<>current_level+1 THEN RAISE EXCEPTION 'online_studio_sequence'; END IF;
  IF EXISTS(SELECT 1 FROM public.kq_online_work_orders w WHERE w.user_id=p_user AND w.kind='studio' AND w.target=track AND w.completed_at IS NULL)
   THEN RAISE EXCEPTION 'online_work_pending'; END IF;$new$);
SELECT pg_temp.kq_commerce_work_patch('public.kq_online_studio_command(uuid,text,jsonb)',
 $old$  cost:=(spec->>'costCents')::INTEGER;
  UPDATE public.kq_online_accounts SET$old$,
 $new$  cost:=(spec->>'costCents')::INTEGER;
  IF public.kq_online_work_enabled(p_user) THEN
   INSERT INTO public.kq_online_work_orders(user_id,kind,target,level,duration_seconds)
    VALUES(p_user,'studio',track,level,4800);
   RETURN jsonb_build_object('track',track,'level',level,'paidCents',cost,
    'readyAt',public.kq_game_elapsed_deadline(now(),4800,public.rpc_kq_game_clock_cutover()));
  END IF;
  UPDATE public.kq_online_accounts SET$new$);
-- Even a legacy client cannot retroactively bypass a paid level in preparation.
SELECT pg_temp.kq_commerce_work_patch('public.kq_work_inner_online_command(uuid,text,jsonb,uuid)',
 $old$ ELSIF p_action='buy-upgrade' THEN
  code:=p_payload->>'code';
  IF o.site_tier='none' THEN RAISE EXCEPTION 'online_site_required'; END IF;
  IF code='photography' AND NOT o.photography THEN cost:=30000; UPDATE public.kq_online_accounts SET photography=true,studio_photography_level=GREATEST(studio_photography_level,1) WHERE user_id=p_user_id;
  ELSIF code='branding' AND NOT o.branding THEN cost:=70000; UPDATE public.kq_online_accounts SET branding=true,studio_branding_level=GREATEST(studio_branding_level,1) WHERE user_id=p_user_id;
  ELSE RAISE EXCEPTION 'online_invalid_request'; END IF;$old$,
 $new$ ELSIF p_action='buy-upgrade' THEN
  code:=p_payload->>'code';
  IF EXISTS(SELECT 1 FROM public.kq_online_work_orders w WHERE w.user_id=p_user_id AND w.kind='studio' AND w.target=code AND w.completed_at IS NULL)
   THEN RAISE EXCEPTION 'online_work_pending'; END IF;
  IF public.kq_online_work_enabled(p_user_id) AND code IN ('photography','branding') THEN
   result:=public.kq_online_studio_command(p_user_id,'buy-studio-level',jsonb_build_object('track',code,'level',1)); cost:=(result->>'paidCents')::INTEGER;
  ELSE
   IF o.site_tier='none' THEN RAISE EXCEPTION 'online_site_required'; END IF;
   IF code='photography' AND NOT o.photography THEN cost:=30000; UPDATE public.kq_online_accounts SET photography=true,studio_photography_level=GREATEST(studio_photography_level,1) WHERE user_id=p_user_id;
   ELSIF code='branding' AND NOT o.branding THEN cost:=70000; UPDATE public.kq_online_accounts SET branding=true,studio_branding_level=GREATEST(studio_branding_level,1) WHERE user_id=p_user_id;
   ELSE RAISE EXCEPTION 'online_invalid_request'; END IF;
  END IF;$new$);

SELECT pg_temp.kq_commerce_work_patch('public.kq_online_merch_command(uuid,text,jsonb)',
 $old$  IF COALESCE(item.quantity,0)+qty>500 THEN RAISE EXCEPTION 'online_merch_stock_limit'; END IF;$old$,
 $new$  IF COALESCE(item.quantity,0)+qty+public.kq_online_merch_pending(p_user,code)>500 THEN RAISE EXCEPTION 'online_merch_stock_limit'; END IF;$new$);
SELECT pg_temp.kq_commerce_work_patch('public.kq_online_merch_command(uuid,text,jsonb)',
 $old$   VALUES(p_user,code,qty,(spec->>'referencePriceCents')::INTEGER,cost)
  ON CONFLICT ON CONSTRAINT kq_online_merch_inventory_pkey DO UPDATE
   SET quantity=public.kq_online_merch_inventory.quantity+qty,purchased_cost_cents=public.kq_online_merch_inventory.purchased_cost_cents+cost,changed_at=now();$old$,
 $new$   VALUES(p_user,code,CASE WHEN public.kq_online_work_enabled(p_user) THEN 0 ELSE qty END,(spec->>'referencePriceCents')::INTEGER,cost)
  ON CONFLICT ON CONSTRAINT kq_online_merch_inventory_pkey DO UPDATE
   SET quantity=public.kq_online_merch_inventory.quantity+EXCLUDED.quantity,purchased_cost_cents=public.kq_online_merch_inventory.purchased_cost_cents+cost,changed_at=now();
  IF public.kq_online_work_enabled(p_user) THEN
   INSERT INTO public.kq_online_work_orders(user_id,kind,target,quantity,duration_seconds)
    VALUES(p_user,'merch',code,qty,28800);
   RETURN jsonb_build_object('code',code,'paidCents',cost,'readyAt',public.kq_game_elapsed_deadline(now(),28800,public.rpc_kq_game_clock_cutover()));
  END IF;$new$);

-- Add the pending inventory to book value, exactly once, until delivered.
SELECT pg_temp.kq_commerce_work_patch('public.kq_treasury_stock_cost(uuid)',
 $old$SELECT COALESCE((SELECT sum(quantity*(public.kq_online_merch_catalog(code)->>'unitCostCents')::BIGINT) FROM public.kq_online_merch_inventory WHERE user_id=p_user),0)+$old$,
 $new$SELECT COALESCE((SELECT sum(quantity*(public.kq_online_merch_catalog(target)->>'unitCostCents')::BIGINT) FROM public.kq_online_work_orders WHERE user_id=p_user AND kind='merch' AND completed_at IS NULL),0)
 +COALESCE((SELECT sum(quantity*(public.kq_online_merch_catalog(code)->>'unitCostCents')::BIGINT) FROM public.kq_online_merch_inventory WHERE user_id=p_user),0)+$new$);

-- Complete at the actual shared deadline, not at a later login. Due work is
-- considered before an order at that instant; prior intervals earn nothing
-- from the still-paused listing, unfinished studio or undelivered articles.
SELECT pg_temp.kq_commerce_work_patch('public.kq_online_settle_until(uuid,timestamptz)',
 $old$  PERFORM public.kq_online_business_at(p_user,cursor_at);$old$,
 $new$  PERFORM public.kq_online_business_at(p_user,cursor_at);
  PERFORM public.kq_online_work_complete(p_user,cursor_at);$new$);
SELECT pg_temp.kq_commerce_work_patch('public.kq_online_settle_until(uuid,timestamptz)',
 $old$  rates:='{}'::JSONB; audience:=0; next_at:=p_until;$old$,
 $new$  rates:='{}'::JSONB; audience:=0; next_at:=LEAST(p_until,public.kq_online_work_next(p_user));$new$);
SELECT pg_temp.kq_commerce_work_patch('public.rpc_kq_online_settle_due(integer)',
 $old$WHERE settled_until<now()-interval '1 minute'
  AND ($old$,
 $new$WHERE settled_until<now()-interval '1 minute'
  AND (public.kq_online_work_next(kq_online_accounts.user_id)<=now() OR $new$);
SELECT pg_temp.kq_commerce_work_patch('public.kq_online_snapshot(uuid)',
 $old$ 'listings',COALESCE((SELECT$old$,
 $new$ 'workVersion',CASE WHEN public.kq_online_work_enabled(p_user) THEN 1 END,'workOrders',public.kq_online_work_snapshot(p_user),
 'listings',COALESCE((SELECT$new$);

REVOKE ALL ON FUNCTION public.kq_online_work_enabled(UUID),public.kq_online_work_next(UUID),
 public.kq_online_work_snapshot(UUID),public.kq_online_merch_pending(UUID,TEXT),
 public.kq_online_work_complete(UUID,TIMESTAMPTZ),public.kq_online_merch_command(UUID,TEXT,JSONB),
 public.kq_online_studio_command(UUID,TEXT,JSONB),public.kq_online_snapshot(UUID),
 public.kq_online_settle_until(UUID,TIMESTAMPTZ),public.kq_work_inner_online_command(UUID,TEXT,JSONB,UUID)
 FROM PUBLIC,anon,authenticated,service_role;

COMMIT;
