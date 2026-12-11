BEGIN;
-- Terralba kit 997 / variant 3633. The four finite components are credited
-- once; the kit itself is not a second stock object. No agronomic dose implied.
DO $migration$
DECLARE old_def text; fragment text;
BEGIN
 old_def:=pg_get_functiondef('public.kq_medium_rules()'::regprocedure);
 IF strpos(old_def,$a$'revision',1$a$)=0 OR strpos(old_def,$a$'recipes',jsonb_build_object($a$)=0 THEN
   RAISE EXCEPTION 'kq_seed_kit_rules_anchor';
 END IF;
 EXECUTE replace(replace(old_def,$a$'revision',1$a$,$a$'revision',2,
 'seedKit',jsonb_build_object('name','Kit Semis Terralba','sourceId',997,'sourceVariant',3633,'priceCents',1990,
 'contents',jsonb_build_object('TERREAUH10',10000,'KIT-COMPOST',2000,'KIT-STRUCTURE',2000,'KIT-MOLASSES',100)),
 'kitComponents',jsonb_build_object('KIT-COMPOST','Lombricompost du kit','KIT-STRUCTURE','Perlite et vermiculite du kit','KIT-MOLASSES','Mélasse du kit')$a$),
 $a$'recipes',jsonb_build_object($a$,$a$'recipes',jsonb_build_object(
   'semis-kit',jsonb_build_object('name','Substrat de semis · Kit Terralba','outputMl',14000,'dryRatePercent',90,
   'inputs',jsonb_build_object('TERREAUH10',10000,'KIT-COMPOST',2000,'KIT-STRUCTURE',2000)),$a$);
 old_def:=pg_get_functiondef('public.rpc_kq_medium(uuid,uuid,jsonb)'::regprocedure);
 fragment:=$a$ ELSIF act='blend' THEN$a$;
 IF strpos(old_def,fragment)=0 OR strpos(old_def,$a$'buy','blend','reserve','cancel'$a$)=0 THEN RAISE EXCEPTION 'kq_seed_kit_rpc_anchor'; END IF;
 old_def:=replace(old_def,$a$'buy','blend','reserve','cancel'$a$,$a$'buy','blend','reserve','cancel','buy-seed-kit','transfer-kit'$a$);
 EXECUTE replace(old_def,fragment,$a$
 ELSIF act='buy-seed-kit' THEN
  info:=rules->'seedKit';
  cost:=(info->>'priceCents')::bigint;
  IF p_command->'expectedCents' IS DISTINCT FROM to_jsonb(cost) THEN RAISE EXCEPTION 'kq_medium_price'; END IF;
  IF cash<cost THEN RAISE EXCEPTION 'kq_medium_cash'; END IF;
  PERFORM public.kq_treasury_initialize(p_user_id);
  UPDATE public.kq_equipment_wallets SET cash_cents=cash_cents-cost,updated_at=clock_timestamp() WHERE user_id=p_user_id;
  INSERT INTO public.kq_medium_ingredient_stock AS s
   SELECT p_user_id,e.key,e.value::bigint FROM jsonb_each(info->'contents') e ORDER BY e.key
   ON CONFLICT(user_id,code) DO UPDATE SET ml=s.ml+excluded.ml;
  PERFORM public.kq_treasury_pair(p_user_id,'culture-input','warehouse-medium:'||p_request_key::text,
    clock_timestamp(),'expense_other','suspense',cost,info->>'name');
 ELSIF act='transfer-kit' THEN
  key:=p_command->>'code';
  IF key IS NULL OR key NOT IN ('KIT-COMPOST','KIT-MOLASSES') THEN RAISE EXCEPTION 'kq_medium_invalid'; END IF;
  -- Fixed transfers preserve the supplier's dual unit (2 L / 1 kg) without
  -- introducing a conversion for generic compost. No effect during transfer.
  required:=CASE key WHEN 'KIT-COMPOST' THEN 2000 ELSE 100 END;
  UPDATE public.kq_medium_ingredient_stock SET ml=ml-required WHERE user_id=p_user_id AND code=key AND ml>=required;
  IF NOT FOUND THEN RAISE EXCEPTION 'kq_medium_stock'; END IF;
  UPDATE public.kq_tco_machines SET compost_g=compost_g+CASE key WHEN 'KIT-COMPOST' THEN 1000 ELSE 0 END,
    molasses_ml=molasses_ml+CASE key WHEN 'KIT-MOLASSES' THEN 100 ELSE 0 END
    WHERE user_id=p_user_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'kq_medium_tco_missing'; END IF;
 ELSIF act='blend' THEN$a$);
END $migration$;
-- Existing allocations carry their saved coefficients. No lot or run is rewritten.
COMMIT;
