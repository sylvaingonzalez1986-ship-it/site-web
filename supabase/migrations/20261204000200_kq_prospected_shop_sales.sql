BEGIN;

-- One named delivery per contact and commerce cycle. Keep the existing sale
-- command authoritative for stock, tariff, treasury, customer demand, and VAT.
CREATE TABLE public.kq_prospected_shop_sales (
 user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 campaign_id UUID NOT NULL,
 contact_id TEXT NOT NULL CHECK(length(contact_id) BETWEEN 3 AND 40),
 quote_id UUID NOT NULL,
 request_key UUID NOT NULL,
 PRIMARY KEY (user_id,campaign_id,contact_id),
 UNIQUE (user_id,request_key)
);
ALTER TABLE public.kq_prospected_shop_sales ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_prospected_shop_sales FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.rpc_kq_prospected_shop_snapshot(p_user_id UUID) RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 SELECT jsonb_build_object(
   'prospecting', COALESCE((SELECT state->'prospecting' FROM public.kq_staff_accounts WHERE user_id=p_user_id),'{}'::JSONB),
   'used', COALESCE((SELECT jsonb_agg(contact_id ORDER BY contact_id) FROM public.kq_prospected_shop_sales
    WHERE user_id=p_user_id AND campaign_id=(SELECT current_run_id FROM public.kq_commerce_accounts WHERE user_id=p_user_id)),'[]'::JSONB));
$$;
REVOKE ALL ON FUNCTION public.rpc_kq_prospected_shop_snapshot(UUID) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_prospected_shop_snapshot(UUID) TO service_role;

CREATE FUNCTION public.rpc_kq_sell_with_prospected_shop(p_user_id UUID,p_payload JSONB,p_request_key UUID) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE q public.kq_commerce_quotes%ROWTYPE; saved public.kq_prospected_shop_sales%ROWTYPE;
 city TEXT; slot INTEGER; contact TEXT; found_count INTEGER; catalog_size INTEGER; limit_units INTEGER; minimum_quality NUMERIC; result JSONB;
BEGIN
 IF p_user_id IS NULL OR p_request_key IS NULL OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'commerce_invalid_request'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::TEXT,0));
 SELECT * INTO saved FROM public.kq_prospected_shop_sales WHERE user_id=p_user_id AND request_key=p_request_key;
 IF FOUND THEN
  IF saved.quote_id IS DISTINCT FROM (p_payload->>'quoteId')::UUID THEN RAISE EXCEPTION 'commerce_request_mismatch'; END IF;
  RETURN public.rpc_kq_commerce_command(p_user_id,'sell',p_payload,p_request_key)||jsonb_build_object('prospectedShopId',saved.contact_id);
 END IF;
 SELECT * INTO q FROM public.kq_commerce_quotes WHERE id=(p_payload->>'quoteId')::UUID AND user_id=p_user_id;
 contact:=q.offer->>'prospectedShopId';
 IF contact IS NULL THEN RETURN public.rpc_kq_commerce_command(p_user_id,'sell',p_payload,p_request_key); END IF;
 IF contact !~ '^[a-z-]+:([1-9]|10)$'
  OR q.campaign_id IS NULL OR (q.offer->>'channel') IS DISTINCT FROM 'cbd-shop' THEN RAISE EXCEPTION 'commerce_offer_changed'; END IF;
 city:=split_part(contact,':',1); slot:=split_part(contact,':',2)::INTEGER;
 -- Must match the authored catalogue; coordinates stay stable as contacts are acquired.
 catalog_size:=CASE city
  WHEN 'rennes' THEN 10 WHEN 'saint-malo' THEN 6 WHEN 'brest' THEN 10 WHEN 'quimper' THEN 6
  WHEN 'saint-brieuc' THEN 6 WHEN 'lannion' THEN 6 WHEN 'vannes' THEN 6 WHEN 'lorient' THEN 6
  WHEN 'fougeres' THEN 3 WHEN 'vitre' THEN 3 WHEN 'redon' THEN 3 WHEN 'pontivy' THEN 3
  WHEN 'morlaix' THEN 3 WHEN 'dinan' THEN 3 WHEN 'nantes' THEN 10 WHEN 'angers' THEN 6 WHEN 'caen' THEN 10
  ELSE 0 END;
 IF slot>catalog_size THEN RAISE EXCEPTION 'commerce_offer_changed'; END IF;

 SELECT (state->'prospecting'->>city)::INTEGER INTO found_count FROM public.kq_staff_accounts WHERE user_id=p_user_id;
 limit_units:=(ARRAY[250,800,400,600])[1+(slot-1)%4];
 minimum_quality:=(ARRAY[6.5,7.5,8,7]::NUMERIC[])[1+(slot-1)%4];
 IF NOT EXISTS(SELECT 1 FROM public.kq_commerce_stock s
  JOIN public.kq_market_lots l ON l.flower_id=s.flower_id AND l.owner_id=s.user_id
  WHERE s.id=q.stock_id AND s.user_id=p_user_id AND s.route='raw' AND l.jury_score>=minimum_quality)
 THEN RAISE EXCEPTION 'commerce_offer_changed'; END IF;
 IF COALESCE(found_count,0)<slot OR COALESCE((q.offer->>'units')::INTEGER,0) NOT BETWEEN 1 AND limit_units THEN RAISE EXCEPTION 'commerce_offer_changed'; END IF;
 INSERT INTO public.kq_prospected_shop_sales(user_id,campaign_id,contact_id,quote_id,request_key)
 VALUES(p_user_id,q.campaign_id,contact,q.id,p_request_key) ON CONFLICT DO NOTHING;
 IF NOT FOUND THEN RAISE EXCEPTION 'commerce_offer_changed'; END IF;
 -- Any rejection below rolls back the contact reservation as well.
 result:=public.rpc_kq_commerce_command(p_user_id,'sell',p_payload,p_request_key);
 IF COALESCE((result->>'replayed')::BOOLEAN,false) THEN RAISE EXCEPTION 'commerce_request_mismatch'; END IF;
 RETURN result||jsonb_build_object('prospectedShopId',contact);
END $$;
REVOKE ALL ON FUNCTION public.rpc_kq_sell_with_prospected_shop(UUID,JSONB,UUID) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_sell_with_prospected_shop(UUID,JSONB,UUID) TO service_role;
COMMIT;
