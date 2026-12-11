BEGIN;
CREATE TABLE public.kq_tco_machines (
 user_id uuid PRIMARY KEY REFERENCES public.kq_equipment_wallets(user_id) ON DELETE CASCADE,
 model text NOT NULL CHECK(model='KITM11'),
 installed boolean NOT NULL DEFAULT false,
 dirty boolean NOT NULL DEFAULT false,
 compost_g int NOT NULL CHECK(compost_g>=0),
 molasses_ml int NOT NULL CHECK(molasses_ml>=0),
 purchased_at timestamptz NOT NULL
);
CREATE TABLE public.kq_tco_batches (
 user_id uuid NOT NULL REFERENCES public.kq_tco_machines(user_id) ON DELETE CASCADE,
 id uuid NOT NULL,
 model text NOT NULL,
 recipe_version int NOT NULL CHECK(recipe_version>0),
 started_at timestamptz NOT NULL,
 ready_at timestamptz NOT NULL CHECK(ready_at>started_at),
 use_by timestamptz NOT NULL CHECK(use_by>ready_at),
 volume_ml int NOT NULL CHECK(volume_ml>0),
 remaining_ml int NOT NULL CHECK(remaining_ml BETWEEN 0 AND volume_ml),
 compost_g int NOT NULL CHECK(compost_g>0),
 molasses_ml int NOT NULL CHECK(molasses_ml>0),
 cash_cost_cents int NOT NULL CHECK(cash_cost_cents>=0),
 estimated int NOT NULL CHECK(estimated BETWEEN 0 AND 100),
 claimed_at timestamptz,
 PRIMARY KEY(user_id,id)
);
CREATE TABLE public.kq_tco_receipts (
 user_id uuid NOT NULL REFERENCES public.kq_equipment_wallets(user_id) ON DELETE CASCADE,
 id uuid NOT NULL,
 command jsonb NOT NULL,
 result jsonb NOT NULL,
 created_at timestamptz NOT NULL,
 PRIMARY KEY(user_id,id)
);
ALTER TABLE public.kq_tco_machines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kq_tco_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kq_tco_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_tco_machines FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON TABLE public.kq_tco_batches FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON TABLE public.kq_tco_receipts FROM PUBLIC,anon,authenticated,service_role;

-- v1: virtual quantities, not instructions for real-life preparation. Catalog
-- data and numeric gameplay settings are presented by the same snapshot used to quote.
CREATE FUNCTION public.kq_tco_rules() RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT jsonb_build_object('model','KITM11','sourceVariant',152,'priceCents',10900,
  'nominalMl',11000,'usefulMl',8000,'airLitresPerHour',432,'filterMicrons',400,'heater',false,
  'starterCompostG',2000,'starterMolassesMl',100,'molassesPackCents',490,'molassesPackMl',100,'recipeVersion',1,'volumesMl',jsonb_build_array(2000,4000,6000,8000),
  'compostGPerVirtualL',100,'molassesMlPerVirtualL',5,'cashCentsPerVirtualL',9,'cleanCents',12,
  'prepGameSeconds',14400,'freshGameSeconds',28800,'baseEstimate',82,'fullEstimate',67);
$$;
REVOKE ALL ON FUNCTION public.kq_tco_rules() FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.kq_tco_snapshot(p_user uuid,p_at timestamptz,p_result jsonb DEFAULT NULL) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_build_object('rules',public.kq_tco_rules(),'serverNow',p_at,'cashCents',w.cash_cents,
 'machine',(SELECT jsonb_build_object('installed',m.installed,'dirty',m.dirty,'compostG',m.compost_g,'molassesMl',m.molasses_ml)
 FROM public.kq_tco_machines m WHERE m.user_id=p_user),
 'freeCompostPortions',coalesce((SELECT public.kq_supply_count(f.units) FROM public.kq_supply_free(p_user) f WHERE f.code='CARE-TERRALBA-LC1'),0),
 'watchGap',(public.kq_warehouse_care_rules()->>'watchGap')::int,
 'canInstall',EXISTS(SELECT 1 FROM public.kq_warehouse_layouts l WHERE l.user_id=p_user),
 'batches',coalesce((SELECT jsonb_agg(a.b) FROM (
 SELECT jsonb_build_object('id',b.id,'volumeMl',b.volume_ml,'remainingMl',b.remaining_ml,
 'startedAt',b.started_at,'readyAt',b.ready_at,'useBy',b.use_by,'estimated',b.estimated,'cashCostCents',b.cash_cost_cents,
 'status',CASE WHEN b.ready_at>p_at THEN 'brewing' WHEN b.remaining_ml=0 THEN 'used'
 WHEN b.use_by<=p_at THEN 'expired' WHEN b.claimed_at IS NULL THEN 'ready' ELSE 'stored' END) AS b
 FROM public.kq_tco_batches b WHERE b.user_id=p_user ORDER BY b.started_at DESC LIMIT 20) a),'[]'::jsonb),
 'zones',coalesce((SELECT jsonb_agg(jsonb_build_object('id',n.zone_id,'water',n.water,'target',n.target,'area',n.area)
 ORDER BY n.zone_id) FROM public.kq_warehouse_care_needs(p_user,p_at) n
 JOIN public.kq_warehouse_layouts l ON l.user_id=p_user
 WHERE public.kq_warehouse_zone_work_access(l.state,n.zone_id)),'[]'::jsonb),
 'history',coalesce((SELECT jsonb_agg(z.result) FROM (
 SELECT e.result FROM public.kq_tco_receipts e WHERE e.user_id=p_user AND e.command->>'action'='apply'
 ORDER BY e.created_at DESC LIMIT 12) z),'[]'::jsonb),'result',p_result)
 FROM public.kq_equipment_wallets w WHERE w.user_id=p_user;
$$;
REVOKE ALL ON FUNCTION public.kq_tco_snapshot(uuid,timestamptz,jsonb) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.rpc_kq_tco(p_user_id uuid,p_request_key uuid DEFAULT NULL,p_command jsonb DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 at_time timestamptz:=clock_timestamp(); r jsonb:=public.kq_tco_rules(); result jsonb;
 m public.kq_tco_machines%ROWTYPE; b public.kq_tco_batches%ROWTYPE; receipt public.kq_tco_receipts%ROWTYPE;
 cash bigint; plan jsonb; act text:=p_command->>'action'; n record; litres int; ml int; cents int:=0;
 compost int; molasses int; ready timestamptz; estimate int; advanced numeric; units int8multirange;
BEGIN
 IF p_user_id IS NULL THEN RAISE EXCEPTION 'kq_tco_invalid'; END IF;
 IF p_command IS NULL AND p_request_key IS NULL THEN RETURN public.kq_tco_snapshot(p_user_id,at_time); END IF;
 IF p_request_key IS NULL OR jsonb_typeof(p_command) IS DISTINCT FROM 'object'
  OR act IS NULL OR act NOT IN ('purchase','install','brew','collect','clean','apply','load-compost','buy-molasses')
 THEN RAISE EXCEPTION 'kq_tco_invalid'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 at_time:=clock_timestamp();
 SELECT * INTO receipt FROM public.kq_tco_receipts WHERE user_id=p_user_id AND id=p_request_key;
 IF FOUND THEN
  IF receipt.command IS DISTINCT FROM p_command THEN RAISE EXCEPTION 'kq_tco_replay'; END IF;
  RETURN public.kq_tco_snapshot(p_user_id,at_time,receipt.result);
 END IF;
 SELECT cash_cents INTO cash FROM public.kq_equipment_wallets WHERE user_id=p_user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'kq_tco_profile'; END IF;
 SELECT * INTO m FROM public.kq_tco_machines WHERE user_id=p_user_id FOR UPDATE;
 SELECT state INTO plan FROM public.kq_warehouse_layouts WHERE user_id=p_user_id;
 IF act='purchase' THEN
  IF m.user_id IS NOT NULL THEN RAISE EXCEPTION 'kq_tco_owned'; END IF;
  cents:=(r->>'priceCents')::int;
  IF p_command->'expectedCents' IS DISTINCT FROM to_jsonb(cents) THEN RAISE EXCEPTION 'kq_tco_quote'; END IF;
  IF cash<cents THEN RAISE EXCEPTION 'kq_tco_cash'; END IF;
  INSERT INTO public.kq_tco_machines VALUES(p_user_id,r->>'model',false,false,
   (r->>'starterCompostG')::int,(r->>'starterMolassesMl')::int,at_time);
  result:=jsonb_build_object('action',act);
 ELSE
  IF m.user_id IS NULL THEN RAISE EXCEPTION 'kq_tco_missing'; END IF;
  IF act='install' THEN
   IF plan IS NULL THEN RAISE EXCEPTION 'kq_tco_layout'; END IF;
   UPDATE public.kq_tco_machines SET installed=true WHERE user_id=p_user_id;
   result:=jsonb_build_object('action',act);
  ELSE
   IF NOT m.installed THEN RAISE EXCEPTION 'kq_tco_missing'; END IF;
   IF act IN ('brew','clean') AND EXISTS(SELECT 1 FROM public.kq_tco_batches j WHERE j.user_id=p_user_id
     AND (j.ready_at>at_time OR (j.use_by>at_time AND j.claimed_at IS NULL)))
   THEN RAISE EXCEPTION 'kq_tco_busy'; END IF;
   IF act='load-compost' THEN
    IF jsonb_typeof(p_command->'portions') IS DISTINCT FROM 'number' OR p_command->>'portions' !~ '^[1-8]$'
    THEN RAISE EXCEPTION 'kq_tco_invalid'; END IF;
    compost:=(p_command->>'portions')::int;
    SELECT public.kq_supply_first(f.units,compost) INTO units FROM public.kq_supply_free(p_user_id) f WHERE f.code='CARE-TERRALBA-LC1';
    IF units IS NULL OR public.kq_supply_count(units)<>compost THEN RAISE EXCEPTION 'kq_tco_stock'; END IF;
    UPDATE public.kq_warehouse_input_stock SET quantity=quantity-compost,remaining_units=remaining_units-units
     WHERE user_id=p_user_id AND code='CARE-TERRALBA-LC1' AND quantity>=compost AND remaining_units @> units;
    IF NOT FOUND THEN RAISE EXCEPTION 'kq_tco_stock'; END IF;
    UPDATE public.kq_tco_machines SET compost_g=compost_g+100*compost WHERE user_id=p_user_id;
    result:=jsonb_build_object('action',act,'compostG',100*compost);
   ELSIF act='buy-molasses' THEN
    cents:=(r->>'molassesPackCents')::int;
    IF p_command->'expectedCents' IS DISTINCT FROM to_jsonb(cents) THEN RAISE EXCEPTION 'kq_tco_quote'; END IF;
    IF cash<cents THEN RAISE EXCEPTION 'kq_tco_cash'; END IF;
    UPDATE public.kq_tco_machines SET molasses_ml=molasses_ml+(r->>'molassesPackMl')::int WHERE user_id=p_user_id;
    result:=jsonb_build_object('action',act);
   ELSIF act='clean' THEN
    IF NOT m.dirty THEN RAISE EXCEPTION 'kq_tco_clean'; END IF;
    cents:=(r->>'cleanCents')::int;
    IF p_command->'expectedCents' IS DISTINCT FROM to_jsonb(cents) THEN RAISE EXCEPTION 'kq_tco_quote'; END IF;
    IF cash<cents THEN RAISE EXCEPTION 'kq_tco_cash'; END IF;
    UPDATE public.kq_tco_machines SET dirty=false WHERE user_id=p_user_id;
    result:=jsonb_build_object('action',act);
   ELSIF act='brew' THEN
    IF m.dirty THEN RAISE EXCEPTION 'kq_tco_clean'; END IF;
    IF NOT (r->'volumesMl' @> jsonb_build_array(p_command->'volumeMl')) THEN RAISE EXCEPTION 'kq_tco_invalid'; END IF;
    ml:=(p_command->>'volumeMl')::int; litres:=ml/1000;
    cents:=litres*(r->>'cashCentsPerVirtualL')::int;
    compost:=litres*(r->>'compostGPerVirtualL')::int; molasses:=litres*(r->>'molassesMlPerVirtualL')::int;
    IF p_command->'expectedCents' IS DISTINCT FROM to_jsonb(cents) THEN RAISE EXCEPTION 'kq_tco_quote'; END IF;
    IF cash<cents THEN RAISE EXCEPTION 'kq_tco_cash'; END IF;
    IF m.compost_g<compost OR m.molasses_ml<molasses THEN RAISE EXCEPTION 'kq_tco_stock'; END IF;
    estimate:=CASE WHEN ml=(r->>'usefulMl')::int THEN (r->>'fullEstimate')::int ELSE (r->>'baseEstimate')::int END;
    ready:=public.kq_game_elapsed_deadline(at_time,(r->>'prepGameSeconds')::numeric,public.rpc_kq_game_clock_cutover());
    INSERT INTO public.kq_tco_batches VALUES(p_user_id,p_request_key,m.model,(r->>'recipeVersion')::int,
     at_time,ready,public.kq_game_elapsed_deadline(ready,(r->>'freshGameSeconds')::numeric,public.rpc_kq_game_clock_cutover()),
     ml,ml,compost,molasses,cents,estimate,NULL);
    UPDATE public.kq_tco_machines SET compost_g=compost_g-compost,molasses_ml=molasses_ml-molasses,dirty=true WHERE user_id=p_user_id;
    result:=jsonb_build_object('action',act,'lotId',p_request_key);
   ELSE
    IF coalesce(p_command->>'lotId','') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN RAISE EXCEPTION 'kq_tco_invalid'; END IF;
    SELECT * INTO b FROM public.kq_tco_batches WHERE user_id=p_user_id AND id=(p_command->>'lotId')::uuid FOR UPDATE;
    IF NOT FOUND OR at_time<b.ready_at OR at_time>=b.use_by OR b.remaining_ml=0 THEN RAISE EXCEPTION 'kq_tco_lot'; END IF;
    IF act='collect' THEN
     IF b.claimed_at IS NOT NULL THEN RAISE EXCEPTION 'kq_tco_lot'; END IF;
     UPDATE public.kq_tco_batches SET claimed_at=at_time WHERE user_id=p_user_id AND id=b.id;
     result:=jsonb_build_object('action',act,'lotId',b.id);
    ELSE
     IF b.claimed_at IS NULL OR jsonb_typeof(p_command->'volumeMl') IS DISTINCT FROM 'number'
       OR p_command->>'volumeMl' !~ '^[0-9]{1,5}$' THEN RAISE EXCEPTION 'kq_tco_invalid'; END IF;
     ml:=(p_command->>'volumeMl')::int;
     IF ml<250 OR ml%250<>0 OR ml>b.remaining_ml THEN RAISE EXCEPTION 'kq_tco_lot'; END IF;
     SELECT * INTO n FROM public.kq_warehouse_care_needs(p_user_id,at_time) c WHERE c.zone_id=p_command->>'zoneId';
     IF NOT FOUND OR NOT public.kq_warehouse_zone_work_access(plan,n.zone_id) OR n.area<=0 THEN RAISE EXCEPTION 'kq_tco_zone'; END IF;
     -- Same moisture state and target as manual irrigation, in the game's
     -- existing 1 virtual litre/m² convention. No biology or yield multiplier.
     IF n.water>n.target-(public.kq_warehouse_care_rules()->>'watchGap')::int OR ml>n.area*1000
      OR EXISTS(SELECT 1 FROM public.kq_warehouse_cleaning_work w WHERE w.user_id=p_user_id AND w.run_id=n.run_id
        AND w.step='water' AND w.care_status IN ('queued','active')) THEN RAISE EXCEPTION 'kq_tco_water'; END IF;
     PERFORM public.kq_player_work_charge(p_user_id,.5);
     advanced:=least(n.target, n.water + (n.target-n.water)*ml::numeric/(n.area*1000));
     UPDATE public.kq_runs SET warehouse_water_at=at_time,warehouse_water_percent=advanced
      WHERE id=n.run_id AND user_id=p_user_id AND status='active'
       AND (warehouse_water_at IS NULL OR warehouse_water_at<=at_time);
     IF NOT FOUND THEN RAISE EXCEPTION 'kq_tco_zone'; END IF;
     UPDATE public.kq_tco_batches SET remaining_ml=remaining_ml-ml WHERE user_id=p_user_id AND id=b.id;
     result:=jsonb_build_object('action',act,'lotId',b.id,'zoneId',n.zone_id,'runId',n.run_id,
      'appliedMl',ml,'waterBefore',n.water,'waterAfter',advanced,'at',at_time);
    END IF;
   END IF;
  END IF;
 END IF;
 IF cents>0 THEN
  PERFORM public.kq_treasury_initialize(p_user_id);
  UPDATE public.kq_equipment_wallets SET cash_cents=cash_cents-cents,updated_at=at_time WHERE user_id=p_user_id;
  PERFORM public.kq_treasury_pair(p_user_id,'culture-input','warehouse-tco:'||p_request_key::text,
   at_time,'expense_other','suspense',cents,CASE act WHEN 'purchase' THEN 'Kit TCO 11 L' WHEN 'brew' THEN 'Fabrication TCO' WHEN 'buy-molasses' THEN 'Mélasse Terralba · 100 mL' ELSE 'Entretien TCO' END);
 END IF;
 INSERT INTO public.kq_tco_receipts VALUES(p_user_id,p_request_key,p_command,result,at_time);
 RETURN public.kq_tco_snapshot(p_user_id,at_time,result);
END $$;
REVOKE ALL ON FUNCTION public.rpc_kq_tco(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_tco(uuid,uuid,jsonb) TO service_role;
COMMIT;
