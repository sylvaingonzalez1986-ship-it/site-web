BEGIN;
SET LOCAL lock_timeout='5s';

-- Opt-in, owner-administered recipe only. No account is enabled by migration.
-- A quota epoch remains the existing commerce campaign, and the shared
-- demand/stock/payment command stays authoritative. This does not fund,
-- recreate or increase any quota.
CREATE TABLE public.kq_commerce_v7_pilots (
 user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 named_shop_recontact BOOLEAN NOT NULL DEFAULT false
);
ALTER TABLE public.kq_commerce_v7_pilots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_commerce_v7_pilots FROM PUBLIC,anon,authenticated,service_role;

-- Preserve the identity of every existing delivery and receipt. Nullable
-- quantity deliberately marks an old one-shot contact as fully served for
-- its original campaign, even if its quote no longer exists.
ALTER TABLE public.kq_prospected_shop_sales
 ADD COLUMN delivered_units INTEGER CHECK(delivered_units BETWEEN 1 AND 800),
 ADD COLUMN delivered_at TIMESTAMPTZ,
 ADD CONSTRAINT kq_named_shop_delivery_pair CHECK((delivered_units IS NULL)=(delivered_at IS NULL));
ALTER TABLE public.kq_prospected_shop_sales DROP CONSTRAINT kq_prospected_shop_sales_pkey,
 ADD PRIMARY KEY (user_id,request_key);
CREATE INDEX kq_named_shop_campaign_contact
 ON public.kq_prospected_shop_sales(user_id,campaign_id,contact_id);
CREATE INDEX kq_named_shop_latest_contact
 ON public.kq_prospected_shop_sales(user_id,contact_id,delivered_at DESC);
REVOKE ALL ON TABLE public.kq_prospected_shop_sales FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.kq_named_shop_recontact_enabled(p_user UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 SELECT COALESCE((SELECT named_shop_recontact FROM public.kq_commerce_v7_pilots WHERE user_id=p_user),false)
$$;

CREATE FUNCTION public.kq_named_shop_relation(p_user UUID,p_campaign UUID,p_contact TEXT,p_at TIMESTAMPTZ) RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 WITH cap AS (
  SELECT (ARRAY[250,800,400,600])[1+(split_part(p_contact,':',2)::INTEGER-1)%4] AS units
 ), current_cycle AS (
  SELECT COALESCE(sum(s.delivered_units),0) AS delivered,
   COALESCE(bool_or(s.delivered_units IS NULL),false) AS legacy_closed
  FROM public.kq_prospected_shop_sales s
  WHERE s.user_id=p_user AND s.campaign_id=p_campaign AND s.contact_id=p_contact
 ), lifetime AS (
  SELECT max(s.delivered_at) AS latest FROM public.kq_prospected_shop_sales s
  WHERE s.user_id=p_user AND s.contact_id=p_contact
 ), relation AS (
  SELECT CASE WHEN legacy_closed THEN 0 ELSE GREATEST(0,cap.units-delivered) END AS remaining,
   public.kq_game_elapsed_deadline(latest,7*14400,public.rpc_kq_game_clock_cutover()) AS next_at
  FROM cap CROSS JOIN current_cycle CROSS JOIN lifetime
 )
 SELECT jsonb_build_object('remainingUnits',remaining,'nextAvailableAt',next_at,
  'available',remaining>0 AND (next_at IS NULL OR next_at<=p_at))
 FROM relation
$$;
REVOKE ALL ON FUNCTION public.kq_named_shop_recontact_enabled(UUID),
 public.kq_named_shop_relation(UUID,UUID,TEXT,TIMESTAMPTZ) FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.rpc_kq_prospected_shop_snapshot(p_user_id UUID) RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 WITH account AS (
   SELECT current_run_id,public.kq_named_shop_recontact_enabled(p_user_id) AS enabled
   FROM public.kq_commerce_accounts WHERE user_id=p_user_id
 ), history AS (
   SELECT DISTINCT s.contact_id FROM public.kq_prospected_shop_sales s CROSS JOIN account a
   WHERE s.user_id=p_user_id AND (a.enabled OR s.campaign_id=a.current_run_id)
 ), relations AS (
   SELECT h.contact_id,public.kq_named_shop_relation(p_user_id,a.current_run_id,h.contact_id,now()) AS details
   FROM history h CROSS JOIN account a WHERE a.enabled
 )
 SELECT jsonb_build_object(
   'pricingVersion',1,
   'prospecting',COALESCE((SELECT state->'prospecting' FROM public.kq_staff_accounts WHERE user_id=p_user_id),'{}'::JSONB),
   'used',COALESCE((SELECT jsonb_agg(h.contact_id ORDER BY h.contact_id) FROM history h
    LEFT JOIN relations r USING(contact_id) WHERE COALESCE((r.details->>'available')::BOOLEAN,false)=false),'[]'::JSONB))
 ||CASE WHEN COALESCE((SELECT enabled FROM account),false)
   THEN jsonb_build_object('relationVersion',1,'relations',COALESCE((SELECT jsonb_object_agg(contact_id,details) FROM relations),'{}'::JSONB))
   ELSE '{}'::JSONB END
$$;

-- Retain all live validation/ownership checks and the exact payment path.
-- A quote reservation, the contact ledger and the shared sale either commit
-- together or roll back together under the same per-owner advisory lock.
DO $$
DECLARE definition TEXT:=pg_get_functiondef('public.rpc_kq_sell_with_prospected_shop(uuid,jsonb,uuid)'::regprocedure);
 anchor TEXT:=$old$ INSERT INTO public.kq_prospected_shop_sales(user_id,campaign_id,contact_id,quote_id,request_key)
 VALUES(p_user_id,q.campaign_id,contact,q.id,p_request_key) ON CONFLICT DO NOTHING;$old$;
 replacement TEXT:=$new$ IF public.kq_named_shop_recontact_enabled(p_user_id) THEN
  IF NOT COALESCE((public.kq_named_shop_relation(p_user_id,q.campaign_id,contact,now())->>'available')::BOOLEAN,false)
   OR (q.offer->>'units')::INTEGER>(public.kq_named_shop_relation(p_user_id,q.campaign_id,contact,now())->>'remainingUnits')::INTEGER
  THEN RAISE EXCEPTION 'commerce_offer_changed'; END IF;
 ELSE
  IF EXISTS(SELECT 1 FROM public.kq_prospected_shop_sales s
    WHERE s.user_id=p_user_id AND s.campaign_id=q.campaign_id AND s.contact_id=contact)
  THEN RAISE EXCEPTION 'commerce_offer_changed'; END IF;
 END IF;
 INSERT INTO public.kq_prospected_shop_sales(user_id,campaign_id,contact_id,quote_id,request_key,delivered_units,delivered_at)
 VALUES(p_user_id,q.campaign_id,contact,q.id,p_request_key,
  CASE WHEN public.kq_named_shop_recontact_enabled(p_user_id) THEN (q.offer->>'units')::INTEGER END,
  CASE WHEN public.kq_named_shop_recontact_enabled(p_user_id) THEN now() END)
 ON CONFLICT DO NOTHING;$new$;
BEGIN
 IF strpos(definition,anchor)=0 THEN RAISE EXCEPTION 'named_shop_relationship_anchor_missing'; END IF;
 EXECUTE replace(definition,anchor,replacement);
END $$;

REVOKE ALL ON FUNCTION public.rpc_kq_prospected_shop_snapshot(UUID),
 public.rpc_kq_sell_with_prospected_shop(UUID,JSONB,UUID) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_prospected_shop_snapshot(UUID),
 public.rpc_kq_sell_with_prospected_shop(UUID,JSONB,UUID) TO service_role;
COMMIT;
