BEGIN;

-- Game-balancing cents TTC/g. Keep 3 EUR as the familiar reference; the
-- willingness ceiling can rise with current quality, reputation and shop type.
CREATE FUNCTION public.kq_named_shop_price_ceiling(p_slot INTEGER,p_quality NUMERIC,p_reputation INTEGER) RETURNS INTEGER
LANGUAGE sql IMMUTABLE STRICT SET search_path=pg_catalog AS $$
 SELECT (300 + (ARRAY[0,12,30,6])[1+(p_slot-1)%4]
  + floor(greatest(0,round(p_quality*100)-700)*30/100)
  + least(45,greatest(0,floor(p_reputation::NUMERIC/100))*5))::INTEGER;
$$;
REVOKE ALL ON FUNCTION public.kq_named_shop_price_ceiling(INTEGER,NUMERIC,INTEGER) FROM PUBLIC,anon,authenticated,service_role;

-- Negotiate only with recorded contacts and only once the DB can settle the
-- selected price. The snapshot reports this capability without live previews.
CREATE OR REPLACE FUNCTION public.rpc_kq_prospected_shop_snapshot(p_user_id UUID) RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 SELECT jsonb_build_object(
   'pricingVersion', 1,
   'prospecting', COALESCE((SELECT state->'prospecting' FROM public.kq_staff_accounts WHERE user_id=p_user_id),'{}'::JSONB),
   'used', COALESCE((SELECT jsonb_agg(contact_id ORDER BY contact_id) FROM public.kq_prospected_shop_sales
    WHERE user_id=p_user_id AND campaign_id=(SELECT current_run_id FROM public.kq_commerce_accounts WHERE user_id=p_user_id)),'[]'::JSONB));
$$;

-- Explicit permissions also on replacement; execute access is limited to
-- the server, which authenticates the player's identity before this call.
REVOKE ALL ON FUNCTION public.rpc_kq_prospected_shop_snapshot(UUID) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_prospected_shop_snapshot(UUID) TO service_role;

-- The existing commerce command still owns stock, quotas, final payment,
-- reputation, VAT, debt, and replay. The named wrapper must have reserved
-- this contact inside the same transaction before any custom tariff is paid.
CREATE OR REPLACE FUNCTION public.kq_customer_demand_validate_sale(p_user UUID,p_stock public.kq_commerce_stock,p_offer JSONB,p_quality NUMERIC,p_event TEXT,p_multiplier NUMERIC) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE matched JSONB; base NUMERIC; tariff NUMERIC; exact NUMERIC; units INTEGER:=(p_offer->>'units')::INTEGER;
 channel TEXT:=p_offer->>'channel'; partners INTEGER; percent NUMERIC; ask NUMERIC; slot INTEGER; rep INTEGER;
BEGIN
 IF p_offer ? 'shopAskCentsPerGram' AND (
  p_stock.route IS DISTINCT FROM 'raw' OR channel IS DISTINCT FROM 'cbd-shop'
  OR COALESCE(p_offer->>'prospectedShopId','') !~ '^[a-z-]+:([1-9]|10)$'
  OR jsonb_typeof(p_offer->'shopAskCentsPerGram') IS DISTINCT FROM 'number'
 ) THEN RAISE EXCEPTION 'commerce_offer_changed'; END IF;
 IF p_stock.route='biomass' OR channel NOT IN ('cbd-shop','wholesale') THEN RETURN; END IF;
 matched:=public.kq_customer_demand_match(p_user,p_stock.id,channel,p_quality,units,now());
 IF NULLIF(p_offer->'customerDemand','null'::JSONB) IS DISTINCT FROM matched THEN RAISE EXCEPTION 'commerce_offer_changed'; END IF;
 IF p_stock.route='raw' THEN
  base:=public.kq_online_raw_professional_price(channel,p_quality,p_event,p_stock.base_unit_cents,p_multiplier);
  IF p_offer ? 'shopAskCentsPerGram' THEN
   ask:=(p_offer->>'shopAskCentsPerGram')::NUMERIC;
   slot:=split_part(p_offer->>'prospectedShopId',':',2)::INTEGER;
   SELECT reputation INTO rep FROM public.kq_equipment_wallets WHERE user_id=p_user;
   IF ask<>trunc(ask) OR ask NOT BETWEEN 210 AND 500
    OR ask>public.kq_named_shop_price_ceiling(slot,p_quality,rep)
    OR NOT EXISTS (
     SELECT 1 FROM public.kq_prospected_shop_sales delivery
     JOIN public.kq_commerce_quotes quote ON quote.id=delivery.quote_id AND quote.user_id=delivery.user_id
     WHERE delivery.user_id=p_user AND delivery.contact_id=p_offer->>'prospectedShopId'
      AND quote.stock_id=p_stock.id AND quote.offer=p_offer
      AND delivery.campaign_id=(SELECT current_run_id FROM public.kq_commerce_accounts WHERE user_id=p_user)
    )
   THEN RAISE EXCEPTION 'commerce_offer_changed'; END IF;
   base:=ask;
  END IF;
 ELSE
  IF channel='cbd-shop' THEN
   SELECT COALESCE(c.shop_partners_start,0) INTO partners FROM public.kq_commerce_accounts a
   LEFT JOIN public.kq_commerce_campaigns c ON c.run_id=a.current_run_id AND c.user_id=a.user_id WHERE a.user_id=p_user;
   percent:=CASE WHEN p_quality>=9.5 THEN 55 WHEN p_quality>=9 THEN 50 WHEN p_quality>=8 THEN 45 ELSE 40 END
    +CASE WHEN partners>=12 THEN 4 WHEN partners>=8 THEN 3 WHEN partners>=4 THEN 2 WHEN partners>=1 THEN 1 ELSE 0 END;
  ELSE
   percent:=CASE p_event WHEN 'promotion' THEN 25 WHEN 'restock' THEN 33 ELSE 30 END;
  END IF;
  base:=round(p_stock.base_unit_cents*p_multiplier*percent/100,6);
 END IF;
 tariff:=round(base*(1+COALESCE((matched->>'bonusPercent')::NUMERIC*(matched->>'units')::NUMERIC/NULLIF(units,0)/100,0)),6);
 exact:=round(p_stock.payout_exact+units*tariff/10,6);
 IF units IS NULL OR units<=0 OR round((p_offer->>'unitCents')::NUMERIC,6) IS DISTINCT FROM tariff
  OR (p_offer->>'payoutExactAfter')::NUMERIC IS DISTINCT FROM exact
  OR (p_offer->>'payoutRoundedAfter')::NUMERIC IS DISTINCT FROM round(exact)
  OR (p_offer->>'payoutCents')::NUMERIC IS DISTINCT FROM round(exact)-p_stock.payout_rounded
 THEN RAISE EXCEPTION 'commerce_offer_changed'; END IF;
 PERFORM public.kq_customer_demand_consume(p_user,channel,matched);
END $$;

REVOKE ALL ON FUNCTION public.kq_customer_demand_validate_sale(UUID,public.kq_commerce_stock,JSONB,NUMERIC,TEXT,NUMERIC)
 FROM PUBLIC,anon,authenticated,service_role;

COMMIT;
