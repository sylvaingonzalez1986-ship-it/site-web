BEGIN;

-- Cosmetic-only, no backfill/reset and no immutable order receipt rewrite.
ALTER TABLE public.kq_online_accounts ADD COLUMN label_album JSONB;
ALTER TABLE public.kq_online_listings ADD COLUMN label JSONB;

CREATE FUNCTION public.kq_online_validate_label(p_label JSONB) RETURNS JSONB
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE
 v_key text;
 v_value jsonb;
 v_seal jsonb;
 v_size int;
 v_x int;
 v_y int;
BEGIN
 IF p_label IS NULL OR p_label='null'::jsonb THEN RETURN NULL; END IF;
 IF jsonb_typeof(p_label) IS DISTINCT FROM 'object' OR octet_length(p_label::text)>3072
    OR NOT (p_label ?& ARRAY['name','noBrand','variety','weight','lineFonts','tone','mark','scene','cut','font','seals'])
    OR (p_label - ARRAY['name','noBrand','variety','weight','lineFonts','tone','mark','scene','cut','font','seals'])<>'{}'::jsonb
 THEN RAISE EXCEPTION 'online_label_invalid'; END IF;
 IF jsonb_typeof(p_label->'noBrand')<>'boolean' OR jsonb_typeof(p_label->'name')<>'string'
    OR jsonb_typeof(p_label->'variety') NOT IN ('string','null')
    OR jsonb_typeof(p_label->'weight') NOT IN ('string','null')
    OR jsonb_typeof(p_label->'lineFonts')<>'array' OR jsonb_typeof(p_label->'seals')<>'array'
 THEN RAISE EXCEPTION 'online_label_invalid'; END IF;
 IF jsonb_array_length(p_label->'lineFonts')<>2 OR jsonb_array_length(p_label->'seals')>3
 THEN RAISE EXCEPTION 'online_label_invalid'; END IF;
 FOREACH v_key IN ARRAY ARRAY['name','variety','weight'] LOOP
  IF char_length(p_label->>v_key)>(CASE v_key WHEN 'weight' THEN 18 ELSE 24 END)
     OR (p_label->>v_key) ~ ('[[:cntrl:]<>'||chr(8234)||'-'||chr(8238)||chr(8294)||'-'||chr(8297)||']')
  THEN RAISE EXCEPTION 'online_label_invalid'; END IF;
 END LOOP;
 PERFORM public.kq_online_integer(p_label->'tone',0,5), public.kq_online_integer(p_label->'mark',0,11),
         public.kq_online_integer(p_label->'scene',0,5), public.kq_online_integer(p_label->'cut',0,2),
         public.kq_online_integer(p_label->'font',0,2);
 FOR v_value IN SELECT value FROM jsonb_array_elements(p_label->'lineFonts') LOOP
  PERFORM public.kq_online_integer(v_value,0,2);
 END LOOP;
 FOR v_seal IN SELECT value FROM jsonb_array_elements(p_label->'seals') LOOP
  IF jsonb_typeof(v_seal)<>'object' OR (v_seal - ARRAY['mark','x','y','r','size'])<>'{}'::jsonb
  THEN RAISE EXCEPTION 'online_label_invalid'; END IF;
  PERFORM public.kq_online_integer(v_seal->'mark',0,11), public.kq_online_integer(v_seal->'r',0,359);
  v_size:=public.kq_online_integer(v_seal->'size',22,42);
  v_x:=public.kq_online_integer(v_seal->'x',19+v_size,281-v_size);
  v_y:=public.kq_online_integer(v_seal->'y',20+v_size,139-v_size);
 END LOOP;
 RETURN p_label;
EXCEPTION WHEN raise_exception THEN
 RAISE EXCEPTION 'online_label_invalid';
END $$;
REVOKE ALL ON FUNCTION public.kq_online_validate_label(JSONB) FROM PUBLIC,anon,authenticated,service_role;

-- Album is private to the authenticated player chosen by the trusted commerce route.
-- No balance, inventory, time, settlement or reputation mutations.
CREATE FUNCTION public.rpc_kq_online_save_label(p_user_id UUID,p_label JSONB,p_request_key UUID) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 v_label jsonb;
 v_album jsonb;
 v_payload jsonb;
 v_action text;
 v_old_payload jsonb;
BEGIN
 IF p_user_id IS NULL OR p_request_key IS NULL THEN RAISE EXCEPTION 'online_invalid_request'; END IF;
 v_label:=public.kq_online_validate_label(p_label);
 IF v_label IS NULL THEN RAISE EXCEPTION 'online_label_invalid'; END IF;
 v_payload:=jsonb_build_object('label',v_label);
 -- Match the online commerce entry point, including its request-key namespace.
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 SELECT COALESCE(o.label_album,'[]'::jsonb) INTO v_album FROM public.kq_online_accounts o
  WHERE o.user_id=p_user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'online_invalid_request'; END IF;
 SELECT r.action,r.payload INTO v_action,v_old_payload FROM public.kq_online_requests r
  WHERE r.user_id=p_user_id AND r.request_key=p_request_key;
 IF FOUND THEN
  IF v_action<>'save-label' OR v_old_payload IS DISTINCT FROM v_payload THEN RAISE EXCEPTION 'online_request_mismatch'; END IF;
  RETURN jsonb_build_object('action','save-label','labelAlbum',v_album,'replayed',true);
 END IF;

 IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_album) AS e(value) WHERE e.value=v_label) THEN
  v_album:=jsonb_build_array(v_label)||COALESCE(
   (SELECT jsonb_agg(items.value ORDER BY items.ord)
    FROM (SELECT value,ord FROM jsonb_array_elements(v_album) WITH ORDINALITY AS e(value,ord) ORDER BY ord LIMIT 31) items),
   '[]'::jsonb);
  UPDATE public.kq_online_accounts SET label_album=v_album WHERE user_id=p_user_id;
 END IF;
 INSERT INTO public.kq_online_requests(user_id,request_key,action,payload,receipt)
 VALUES(p_user_id,p_request_key,'save-label',v_payload,jsonb_build_object('action','save-label'));
 RETURN jsonb_build_object('action','save-label','labelAlbum',v_album,'replayed',false);
END $$;
REVOKE ALL ON FUNCTION public.rpc_kq_online_save_label(UUID,JSONB,UUID) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_kq_online_save_label(UUID,JSONB,UUID) TO service_role;

-- Keep the actual commerce flow (work, stock, price, packaging, receipts) intact:
-- attach a validated immutable copy at the single listing insertion point.
DO $$
DECLARE
 v_body text;
 v_anchor text;
BEGIN
 SELECT pg_get_functiondef('public.kq_work_inner_online_command(uuid,text,jsonb,uuid)'::regprocedure) INTO v_body;
 v_anchor:=$a$packaging_cost_cents,packed_quality)
  VALUES(p_user_id,s.id,grams,code,price,qty,qty,amount,(condition->>'conditionScore')::NUMERIC) RETURNING id INTO listing;$a$;
 IF length(v_body)-length(replace(v_body,v_anchor,''))<>length(v_anchor) THEN
  RAISE EXCEPTION 'kq_shop_labels_unexpected_listing_command';
 END IF;
 EXECUTE replace(v_body,v_anchor,$b$packaging_cost_cents,packed_quality,label)
  VALUES(p_user_id,s.id,grams,code,price,qty,qty,amount,(condition->>'conditionScore')::NUMERIC,
   public.kq_online_validate_label(p_payload->'label')) RETURNING id INTO listing;$b$);

 SELECT pg_get_functiondef('public.kq_online_snapshot(uuid)'::regprocedure) INTO v_body;
 v_anchor:=$a$'listings',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',l.id,$a$;
 IF length(v_body)-length(replace(v_body,v_anchor,''))<>length(v_anchor) THEN
  RAISE EXCEPTION 'kq_shop_labels_unexpected_online_snapshot';
 END IF;
 EXECUTE replace(v_body,v_anchor,$b$'labelAlbum',COALESCE(o.label_album,'[]'::jsonb),
 'listings',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',l.id,'label',l.label,$b$);
END $$;

NOTIFY pgrst,'reload schema';
COMMIT;
