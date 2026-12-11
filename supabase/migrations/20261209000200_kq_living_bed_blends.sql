BEGIN;
ALTER TABLE public.kq_living_beds ADD COLUMN mix jsonb;
-- 101–115 are the faster-drying mixtures; preserve every historical value.
ALTER TABLE public.kq_runs DROP CONSTRAINT kq_runs_warehouse_medium_rate_percent_check;
ALTER TABLE public.kq_runs ADD CONSTRAINT kq_runs_warehouse_medium_rate_percent_check
 CHECK (warehouse_medium_rate_percent BETWEEN 70 AND 115);

CREATE FUNCTION public.kq_bed_mix_profile(verm int,structure int,compost int,biochar int) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE holding int; air int; excess int; rate int;
BEGIN
 -- Inputs are L/m² except biochar (g/m²); all coefficients are game balance.
 -- Returns fit against three fictional watering contexts, not measured yield.
 holding:=greatest(10,least(90,round(50+0.38*least(verm,70)-0.25*structure+0.13*least(compost,40)+0.006*least(biochar,1200))::int));
 air:=greatest(10,least(90,round(50+0.45*least(structure,80)-0.29*verm-0.15*compost-0.004*greatest(0,biochar-1200))::int));
 excess:=round(greatest(0,compost-40)*0.45+greatest(0,verm-70)*0.13+greatest(0,biochar-1200)*0.009)::int;
 rate:=greatest(70,least(115,round(100-(holding-50)*0.64+(air-50)*0.23)::int));
 RETURN jsonb_build_object('holding',holding,'air',air,'dryRate',rate,'reserve',CASE WHEN compost BETWEEN 15 AND 40 THEN 4 ELSE 3 END,
  'excess',excess,'rootStress',least(20,round(0.6*greatest(0,42-air)+0.33*excess)::int),'scores',jsonb_build_object(
   'fast',greatest(0,100-2*abs(holding-68)-abs(air-45)-excess),
   'balanced',greatest(0,100-2*abs(holding-50)-abs(air-50)-excess),
   'wet',greatest(0,100-2*abs(holding-38)-abs(air-72)-excess)));
END $$;

CREATE FUNCTION public.kq_bed_mix_quote(p_user uuid,p_command jsonb) RETURNS jsonb
LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE zid text:=p_command->>'zoneId'; a int; d jsonb:=p_command->'dosage'; k text;
 valor numeric; v int; st int; c int; b int; base int;
 counts jsonb; info jsonb:=public.kq_medium_rules()->'ingredients'; row record;
 on_hand bigint; pack_size bigint; pack_cost bigint; packs bigint; shortage bigint;
 rows jsonb:='[]'; cost bigint:=0; available boolean:=true; quote jsonb;
BEGIN
 SELECT z.area INTO a FROM public.kq_medium_zones(p_user) z WHERE id=zid AND NOT z.running;
 IF NOT FOUND OR NOT EXISTS(SELECT FROM public.kq_warehouse_layouts w
   WHERE user_id=p_user AND public.kq_living_bed_installed(w.state,zid,a))
  THEN RAISE EXCEPTION 'kq_bed_unavailable'; END IF;
 IF jsonb_typeof(d) IS DISTINCT FROM 'object' OR p_command->'expectedArea' IS DISTINCT FROM to_jsonb(a)
  THEN RAISE EXCEPTION 'kq_bed_mix_invalid'; END IF;
 IF EXISTS(SELECT FROM jsonb_object_keys(d) x WHERE x NOT IN ('verm','structure','compost','biochar'))
  THEN RAISE EXCEPTION 'kq_bed_mix_invalid'; END IF;
 FOREACH k IN ARRAY ARRAY['verm','structure','compost','biochar'] LOOP
  IF jsonb_typeof(d->k) IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'kq_bed_mix_invalid'; END IF;
  valor:=(d->>k)::numeric;
  IF valor<>trunc(valor) OR valor<0 OR valor>(CASE WHEN k='biochar' THEN 3000 ELSE 150 END)
   THEN RAISE EXCEPTION 'kq_bed_mix_invalid'; END IF;
 END LOOP;
 v:=(d->>'verm')::int;st:=(d->>'structure')::int;c:=(d->>'compost')::int;b:=(d->>'biochar')::int;
 base:=250-v-st-c;
 IF base<50 THEN RAISE EXCEPTION 'kq_bed_mix_invalid'; END IF;
 counts:=jsonb_build_object('TERREAUH10',base*a*1000,'VERMICULITE5',v*a*1000,'KIT-STRUCTURE',st*a*1000,'KIT-COMPOST',c*a*1000,'BIOCHAR1',b*a);
 FOR row IN SELECT e.key,e.value::bigint required FROM jsonb_each(counts) e WHERE e.value::bigint>0 ORDER BY e.key LOOP
  SELECT ml INTO on_hand FROM public.kq_medium_ingredient_stock WHERE user_id=p_user AND code=row.key;
  on_hand:=coalesce(on_hand,0); shortage:=greatest(0,row.required-on_hand);
  pack_size:=coalesce(info->row.key->>'packMl',info->row.key->>'packGrams')::bigint;
  pack_cost:=(info->row.key->>'priceCents')::bigint;
  packs:=CASE WHEN pack_size>0 THEN ceil(shortage::numeric/pack_size)::bigint ELSE 0 END;
  IF shortage>0 AND packs=0 THEN available:=false; END IF;
  cost:=cost+coalesce(packs*pack_cost,0);
  rows:=rows||jsonb_build_object('code',row.key,'required',row.required,'onHand',on_hand,
   'packSize',pack_size,'packs',packs,'packCents',pack_cost,'unit',CASE row.key WHEN 'BIOCHAR1' THEN 'g' ELSE 'mL' END);
 END LOOP;
 quote:=jsonb_build_object('zoneId',zid,'area',a,'dosage',d,'base',base,'volumeMl',a*250000,
  'rows',rows,'costCents',cost,'available',available,'profile',public.kq_bed_mix_profile(v,st,c,b));
 RETURN quote||jsonb_build_object('quoteKey',md5(quote::text));
END $$;

ALTER FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) RENAME TO kq_medium_before_bed_blends;
REVOKE ALL ON FUNCTION public.kq_medium_before_bed_blends(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.rpc_kq_medium(p_user_id uuid,p_request_key uuid DEFAULT NULL,p_command jsonb DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE act text:=p_command->>'action'; zid text:=p_command->>'zoneId'; q jsonb; old_cmd jsonb; cash bigint; cost bigint; row jsonb;
BEGIN
 IF p_user_id IS NULL THEN RAISE EXCEPTION 'kq_medium_profile'; END IF;
 IF coalesce(act,'') NOT IN ('bed-mix-quote','bed-mix') THEN
  RETURN public.kq_medium_before_bed_blends(p_user_id,p_request_key,p_command);
 END IF;
 IF act='bed-mix-quote' THEN
  q:=public.kq_bed_mix_quote(p_user_id,p_command);
  RETURN jsonb_build_object('mixQuote',q);
 END IF;
 IF p_request_key IS NULL THEN RAISE EXCEPTION 'kq_medium_invalid'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 SELECT command INTO old_cmd FROM public.kq_medium_receipts WHERE user_id=p_user_id AND request_key=p_request_key;
 IF FOUND THEN
  IF old_cmd IS DISTINCT FROM p_command THEN RAISE EXCEPTION 'kq_medium_replay'; END IF;
  RETURN public.kq_medium_before_bed_blends(p_user_id,NULL,NULL);
 END IF;
 SELECT cash_cents INTO cash FROM public.kq_equipment_wallets WHERE user_id=p_user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'kq_medium_profile'; END IF;
 IF EXISTS(SELECT FROM public.kq_living_beds WHERE user_id=p_user_id AND zone_id=zid) THEN RAISE EXCEPTION 'kq_bed_already'; END IF;
 IF EXISTS(SELECT FROM public.kq_pot_next_zones WHERE user_id=p_user_id AND zone_id=zid)
    OR EXISTS(SELECT FROM public.kq_medium_next_zones WHERE user_id=p_user_id AND zone_id=zid)
  THEN RAISE EXCEPTION 'kq_bed_plan_changed'; END IF;
 q:=public.kq_bed_mix_quote(p_user_id,p_command);
 IF q->'quoteKey' IS DISTINCT FROM p_command->'quoteKey' THEN RAISE EXCEPTION 'kq_bed_mix_quote_changed'; END IF;
 IF q->'available'<>'true'::jsonb THEN RAISE EXCEPTION 'kq_medium_stock'; END IF;
 cost:=(q->>'costCents')::bigint;
 IF cash<cost THEN RAISE EXCEPTION 'kq_medium_cash'; END IF;
 IF cost>0 THEN
  PERFORM public.kq_treasury_initialize(p_user_id);
  UPDATE public.kq_equipment_wallets SET cash_cents=cash_cents-cost,updated_at=clock_timestamp() WHERE user_id=p_user_id;
  PERFORM public.kq_treasury_pair(p_user_id,'culture-input','warehouse-bed:'||p_request_key::text,
    clock_timestamp(),'expense_other','suspense',cost,'Ingrédients du bac de sol vivant');
 END IF;
 FOR row IN SELECT jsonb_array_elements(q->'rows') LOOP
  INSERT INTO public.kq_medium_ingredient_stock VALUES(p_user_id,row->>'code',
   (row->>'onHand')::bigint+coalesce((row->>'packSize')::bigint*(row->>'packs')::bigint,0)-(row->>'required')::bigint)
   ON CONFLICT(user_id,code) DO UPDATE SET ml=excluded.ml;
 END LOOP;
 INSERT INTO public.kq_living_beds(user_id,zone_id,area,reserve,mix)
  VALUES(p_user_id,zid,(q->>'area')::int,(q#>>'{profile,reserve}')::int,
   jsonb_build_object('dosage',q->'dosage','base',q->'base','profile',q->'profile'));
 INSERT INTO public.kq_medium_receipts VALUES(p_user_id,p_request_key,p_command);
 RETURN public.kq_medium_before_bed_blends(p_user_id,NULL,NULL);
END $$;

-- Existing data and old bed behaviour remain unchanged.
DO $apply$
DECLARE body text; anchor text;
BEGIN
 body:=pg_get_functiondef('public.kq_living_bed_snapshot(uuid)'::regprocedure);
 anchor:=$a$'covered',b.covered,$a$;
 IF strpos(body,anchor)=0 THEN RAISE EXCEPTION 'kq_bed_snapshot_anchor'; END IF;
 EXECUTE replace(body,anchor,$a$'mix',b.mix,'covered',b.covered,$a$);
 body:=pg_get_functiondef('public.kq_living_bed_sow()'::regprocedure);
 anchor:=$a$IF b.covered THEN NEW.warehouse_medium_rate_percent:=85; END IF;$a$;
 IF strpos(body,anchor)=0 THEN RAISE EXCEPTION 'kq_bed_water_anchor'; END IF;
 EXECUTE replace(body,anchor,$a$IF b.mix IS NOT NULL THEN
  NEW.state:=NEW.state||jsonb_build_object('livingBedRootStress',jsonb_build_object('zoneId',b.zone_id,'lossPercent',(b.mix#>>'{profile,rootStress}')::int));
  NEW.warehouse_medium_rate_percent:=greatest(70,(b.mix#>>'{profile,dryRate}')::int-CASE WHEN b.covered THEN 15 ELSE 0 END);
 ELSIF b.covered THEN NEW.warehouse_medium_rate_percent:=85; END IF;$a$);
END $apply$;
REVOKE ALL ON FUNCTION public.kq_bed_mix_profile(int,int,int,int),public.kq_bed_mix_quote(uuid,jsonb),
 public.rpc_kq_medium(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
