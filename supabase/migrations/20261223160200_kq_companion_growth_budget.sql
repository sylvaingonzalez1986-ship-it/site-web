BEGIN;
SET LOCAL lock_timeout='5s';

-- Only beds enrolled in the existing shared ledger use this model. Legacy
-- witnesses must settle exactly once, according to their original rules.
-- New growth purchases whole game points before using their milli-points.
-- Negative carry is the unused fraction of a paid point. A positive carry
-- from v1 remains due, but never charges a dormant plant.
CREATE FUNCTION public.kq_companion_funding_v2(
 proposals jsonb, stock jsonb, carry jsonb, reserved jsonb, billable boolean)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE
 a jsonb; ident text; profile jsonb; mineral text; old bigint; rate int; free bigint;
 debit bigint; cost bigint; proposed int; gain int; funded boolean;
 zero jsonb:=public.kq_resource_step(0); due jsonb; taken jsonb; rest jsonb;
 next_carry jsonb:='{}'; timeline jsonb:='[]'; receipts jsonb:='[]';
BEGIN
 -- Witness order is stable (bed position, then immutable plant identity).
 FOR a IN SELECT value FROM jsonb_array_elements(proposals) LOOP
  ident:=a->>'id';
  profile:=public.kq_companion_mineral_coefficients_v1(a->>'species');
  IF ident IS NULL OR profile IS NULL THEN CONTINUE; END IF;
  funded:=a ? 'potential';
  proposed:=CASE WHEN billable THEN coalesce(a->>'potential',a->>'increase')::int ELSE 0 END;
  gain:=CASE WHEN billable THEN (a->>'increase')::int ELSE 0 END;
  IF funded AND gain>0 THEN
   FOREACH mineral IN ARRAY ARRAY['n','p','k','mg'] LOOP
    old:=coalesce((carry#>>ARRAY[ident,mineral])::bigint,0);
    free:=greatest(0,(stock->>mineral)::bigint-(reserved->>mineral)::bigint);
    rate:=(profile->>mineral)::int;
    gain:=least(gain,greatest(0,(1000*free-old)/rate));
   END LOOP;
  END IF;
  due:=zero; taken:=zero; rest:=zero;
  FOREACH mineral IN ARRAY ARRAY['n','p','k','mg'] LOOP
   old:=coalesce((carry#>>ARRAY[ident,mineral])::bigint,0);
   rate:=(profile->>mineral)::int;
   cost:=old+gain*rate;
   IF funded THEN
    debit:=CASE WHEN gain>0 THEN greatest(0,(cost+999)/1000) ELSE 0 END;
    rest:=jsonb_set(rest,ARRAY[mineral],to_jsonb(cost-1000*debit));
    due:=jsonb_set(due,ARRAY[mineral],to_jsonb(
      CASE WHEN proposed>0 THEN greatest(0,(old+proposed*rate+999)/1000) ELSE 0 END));
   ELSE
    debit:=least(cost/1000,greatest(0,(stock->>mineral)::bigint-(reserved->>mineral)::bigint));
    rest:=jsonb_set(rest,ARRAY[mineral],to_jsonb(cost%1000));
    due:=jsonb_set(due,ARRAY[mineral],to_jsonb(cost/1000));
   END IF;
   taken:=jsonb_set(taken,ARRAY[mineral],to_jsonb(debit));
  END LOOP;
  next_carry:=jsonb_set(next_carry,ARRAY[ident],rest);
  timeline:=timeline||jsonb_build_array(a||jsonb_build_object('increase',gain));
  IF due<>zero THEN
   stock:=public.kq_resource_add(stock,taken,-1);
   receipts:=receipts||jsonb_build_array(jsonb_build_object(
    'id',ident,'species',a->>'species','demand',due,'taken',taken));
  END IF;
 END LOOP;
 RETURN jsonb_build_object('stock',stock,'carry',next_carry,'interval',timeline,'receipts',receipts);
END $$;

-- Recompute visible plant properties from the affordable gain, retaining
-- water, age, physical losses, and all unrelated game state.
CREATE FUNCTION public.kq_companion_limit_mass_v2(plants jsonb,proposals jsonb,approved jsonb)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE
 change record; p jsonb; cfg jsonb; mass int; stage text;
BEGIN
 FOR change IN
  SELECT (x.n-1)::int idx,(a->>'increase')::int-(b->>'increase')::int cut
  FROM jsonb_array_elements(plants) WITH ORDINALITY AS x(plant,n)
  JOIN jsonb_array_elements(proposals) a ON plant->>'id'=a->>'id'
  JOIN jsonb_array_elements(approved) b ON a->>'id'=b->>'id'
  WHERE (a->>'increase')::int>(b->>'increase')::int AND plant->>'container'='bed'
 LOOP
  p:=plants->change.idx;
  cfg:=public.kq_bed_companion_catalog(p->>'species');
  mass:=greatest(0,(p->>'biomass')::int-change.cut);
  stage:=CASE WHEN mass=0 OR p->>'stage'='senescent' THEN 'senescent'
   WHEN mass<23 THEN 'seedling'
   WHEN mass BETWEEN (cfg->>'flowerAt')::int AND (cfg->>'flowerEnd')::int THEN 'flowering'
   ELSE 'growing' END;
  plants:=jsonb_set(plants,ARRAY[change.idx::text],p||jsonb_build_object('biomass',mass,'stage',stage,
   'flowers',CASE WHEN stage='flowering' THEN mass ELSE 0 END,
   'cover',mass*(cfg->>'coverRate')::int/100,'roots',mass*(cfg->>'rootRate')::int/100));
 END LOOP;
 RETURN plants;
END $$;

-- Private provenance in companion_state. Each bed plant carries only the
-- nitrogen incorporated by funded growth, in milli-points. Do not assign
-- invented contents to old biomass, new seedlings or independent pots.
-- Decomposers process a mixture of fresh and fragmented litter. Allocate
-- only a proportional share of its N, leaving rounding dust in the pool.
CREATE FUNCTION public.kq_companion_organic_v2(
 book jsonb, plants jsonb, litter int, processed bigint, interval_paid jsonb, manual boolean)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE
 current_live jsonb:='{}'; p jsonb; prev record; mass int; ident text; n bigint;
 prev_mass int; clipped bigint; incorporated bigint; recycled bigint:=coalesce((book->>'processedN')::bigint,0);
 pending bigint:=coalesce((book->>'litterN')::bigint,0);
 moved bigint:=greatest(0,processed-(book->>'processed')::bigint);
 prior_litter int:=coalesce((book->>'litter')::int,0);
BEGIN
 IF prior_litter>0 AND moved>0 THEN
  n:=pending*least(moved,prior_litter)/prior_litter;
  pending:=pending-n; recycled:=recycled+n;
 END IF;
 FOR p IN SELECT value FROM jsonb_array_elements(plants) WHERE value->>'container'='bed' LOOP
  ident:=p->>'id'; mass:=(p->>'biomass')::int;
  prev_mass:=coalesce((book#>>ARRAY['live',ident,'mass'])::int,mass);
  n:=coalesce((book#>>ARRAY['live',ident,'n'])::bigint,0);
  SELECT (q->>'increase')::int*(public.kq_companion_mineral_coefficients_v1(q->>'species')->>'n')::int
    INTO incorporated FROM jsonb_array_elements(interval_paid) q WHERE q->>'id'=ident;
  IF mass<prev_mass THEN
   clipped:=n*(prev_mass-mass)/prev_mass;
   n:=n-clipped;
   IF manual OR p->>'stage'='senescent' THEN pending:=pending+clipped; END IF;
  END IF;
  current_live:=jsonb_set(current_live,ARRAY[ident],jsonb_build_object(
   'mass',mass,'n',n+coalesce(incorporated,0)));
 END LOOP;
 IF manual THEN
  FOR prev IN SELECT * FROM jsonb_each(book->'live') LOOP
   IF NOT current_live ? prev.key THEN pending:=pending+(prev.value->>'n')::bigint; END IF;
  END LOOP;
 END IF;
 RETURN jsonb_build_object('live',current_live,'processed',processed,'litter',litter,
  'litterN',CASE WHEN litter>0 THEN pending ELSE 0 END,'processedN',recycled);
END $$;

-- Keep local moisture sampling, litter organisms, water windows and the
-- existing settlement lock/order. Use one allocator for projection and
-- posting. A physical checkpoint may run several days ahead of settlement.
DO $growth$
DECLARE fn regprocedure; def text; needle text; replacement text;
BEGIN
 fn:='public.kq_bed_companion_project(jsonb,timestamptz,public.kq_living_beds)'::regprocedure;
 def:=pg_get_functiondef(fn);
 FOR needle,replacement IN SELECT * FROM (VALUES
 (' FOR i IN 1..days LOOP',
 $s$ IF mineral_trace IS NOT NULL THEN
  projected_stock:=b.resource_ledger->'available';
  projected_carry:=coalesce(b.companion_mineral_carry,'{}');
  -- Reconstruct outstanding purchases from retained intervals, including
  -- witnesses written by the previous version before this migration.
  FOR entry IN SELECT * FROM jsonb_each(mineral_trace) ORDER BY key::numeric LOOP
   boundary:=to_timestamp(entry.key::double precision);
   IF boundary<=b.companion_mineral_at THEN CONTINUE; END IF;
   plan:=public.kq_companion_funding_v2(entry.value,projected_stock,projected_carry,
    public.kq_companion_points_after_v1(b.companion_mineral_credit_fences,boundary),
    b.companion_mineral_started_at IS NULL OR prior_at>=b.companion_mineral_started_at);
   projected_stock:=plan->'stock'; projected_carry:=plan->'carry'; prior_at:=boundary;
  END LOOP;
 END IF;
 FOR i IN 1..days LOOP$s$),
 (' days int:=least(240,floor(elapsed/14400)); i int;',
  $s$ days int:=least(240,floor(elapsed/14400)); i int;
 projected_stock jsonb; projected_carry jsonb; entry record; boundary timestamptz;
 prior_at timestamptz:=b.companion_mineral_at; proposals jsonb; plan jsonb;
 organic jsonb:=state->'organicV2'; billable boolean;$s$),
 ($s$   mineral_trace:=jsonb_set(mineral_trace,ARRAY[extract(epoch FROM sample_at)::text],
    public.kq_companion_growth_witness_v1(plants,out_plants));$s$,
 $s$   billable:=b.companion_mineral_started_at IS NULL OR prior_at>=b.companion_mineral_started_at;
   SELECT coalesce(jsonb_agg(x||jsonb_build_object('potential',x->'increase') ORDER BY ord),'[]')
    INTO proposals FROM jsonb_array_elements(public.kq_companion_growth_witness_v1(plants,out_plants))
     WITH ORDINALITY AS raw(x,ord);
   plan:=public.kq_companion_funding_v2(proposals,projected_stock,projected_carry,
    public.kq_companion_points_after_v1(b.companion_mineral_credit_fences,sample_at),billable);
   -- A partially elapsed enrollment day keeps its prior physical behaviour
   -- and confers no claim on the mineral pool or on future litter credits.
   IF billable AND proposals IS DISTINCT FROM plan->'interval' THEN
    out_plants:=public.kq_companion_limit_mass_v2(out_plants,proposals,plan->'interval');
   END IF;
   projected_stock:=plan->'stock'; projected_carry:=plan->'carry'; prior_at:=sample_at;
   organic:=public.kq_companion_organic_v2(organic,out_plants,fresh+fragments,processed,plan->'interval',false);
   mineral_trace:=jsonb_set(mineral_trace,ARRAY[extract(epoch FROM sample_at)::text],plan->'interval');$s$),
 ($s$state||jsonb_build_object('mineralIntervals',mineral_trace)$s$,
  $s$state||jsonb_build_object('mineralIntervals',mineral_trace,'organicV2',organic)$s$)
 ) changes(needle,replacement) LOOP
  IF length(def)-length(replace(def,needle,''))<>length(needle) THEN
   RAISE EXCEPTION 'kq_companion_funding_projector_drift: %',needle;
  END IF;
  def:=replace(def,needle,replacement);
 END LOOP;
 EXECUTE def;

 fn:='public.kq_settle_companion_minerals_v1(uuid,text,timestamptz,integer,uuid)'::regprocedure;
 def:=pg_get_functiondef(fn);
 FOR needle,replacement IN SELECT * FROM (VALUES
 ('state_after jsonb; witness jsonb; a jsonb; profile jsonb; carry jsonb; next_carry jsonb;',
  'state_after jsonb; witness jsonb; plan jsonb; carry jsonb; next_carry jsonb;'),
 ($s$   witness:=public.kq_companion_growth_witness_v1(b.companion_state->'plants',state_after->'plants');$s$,
  $s$   witness:=state_after#>ARRAY['mineralIntervals',trace_key];
   IF jsonb_typeof(witness) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'kq_companion_missing_projection'; END IF;$s$),
 ($s$  receipt_plants:='[]'; next_carry:='{}';
  FOR a IN SELECT value FROM jsonb_array_elements(witness) LOOP
   id:=a->>'id';
   profile:=public.kq_companion_mineral_coefficients_v1(a->>'species');
   IF profile IS NULL OR id IS NULL THEN CONTINUE; END IF;
   increase:=CASE WHEN b.companion_mineral_started_at IS NOT NULL
      AND cursor_at<b.companion_mineral_started_at THEN 0 ELSE (a->>'increase')::int END;
   remainder:=zero; demanded:=zero; taken:=zero;
   FOREACH nutrient IN ARRAY ARRAY['n','p','k','mg'] LOOP
    units:=coalesce((carry#>>ARRAY[id,nutrient])::bigint,0) + increase*(profile->>nutrient)::bigint;
    wanted:=units/1000;
    debit:=least(wanted,greatest(0,(stock->>nutrient)::bigint-(reserved->>nutrient)::bigint));
    remainder:=jsonb_set(remainder,ARRAY[nutrient],to_jsonb(units%1000));
    demanded:=jsonb_set(demanded,ARRAY[nutrient],to_jsonb(wanted));
    taken:=jsonb_set(taken,ARRAY[nutrient],to_jsonb(debit));
   END LOOP;
   next_carry:=jsonb_set(next_carry,ARRAY[id],remainder);
   IF demanded<>zero THEN
    stock:=public.kq_resource_add(stock,taken,-1);
    receipt_plants:=receipt_plants||jsonb_build_array(jsonb_build_object(
     'id',id,'species',a->>'species','demand',demanded,'taken',taken));
   END IF;
  END LOOP;$s$,
 $s$  plan:=public.kq_companion_funding_v2(witness,stock,carry,reserved,
   b.companion_mineral_started_at IS NULL OR cursor_at>=b.companion_mineral_started_at);
  stock:=plan->'stock'; next_carry:=plan->'carry'; receipt_plants:=plan->'receipts';
  IF (b.companion_mineral_started_at IS NULL OR cursor_at>=b.companion_mineral_started_at)
    AND witness IS DISTINCT FROM plan->'interval' THEN
   -- A root reading may have intervened after an advance projection.
   -- Remove only unfunded growth from the still-present plant.
   state_after:=jsonb_set(state_after,'{plants}',public.kq_companion_limit_mass_v2(
    state_after->'plants',witness,plan->'interval'));
  END IF;$s$),
 ('  carry:=next_carry; cursor_at:=t; b.companion_state:=state_after;',
  $s$  carry:=next_carry; cursor_at:=t; b.companion_state:=state_after;
  b.companion_mineral_at:=cursor_at; b.companion_mineral_carry:=carry;$s$)
 ) changes(needle,replacement) LOOP
  IF length(def)-length(replace(def,needle,''))<>length(needle) THEN
   RAISE EXCEPTION 'kq_companion_funding_settlement_drift: %',needle;
  END IF;
  def:=replace(def,needle,replacement);
 END LOOP;
 EXECUTE def;
END $growth$;

-- Both gates must open. Organic N has to have reached processed litter and
-- the matching mineral purchases must already be posted. The original
-- release rate (one N per 12 matter units per m²) is a third ceiling.
-- Keep earlier returns, processing and enrollment untouched.
CREATE OR REPLACE FUNCTION public.kq_bed_companion_nitrogen_checkpoint() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 processed_before bigint:=coalesce((OLD.companion_state->>'processed')::bigint,0);
 processed_after bigint:=coalesce((NEW.companion_state->>'processed')::bigint,0);
 carried int; available_units bigint; credit bigint; divisor int:=12*greatest(1,NEW.area);
 book jsonb; account jsonb; funded bigint; total_returned bigint; matured bigint;
BEGIN
 IF NEW.companion_state IS NOT DISTINCT FROM OLD.companion_state OR NEW.companion_state IS NULL THEN RETURN NEW; END IF;
 INSERT INTO public.kq_bed_companion_nitrogen(user_id,zone_id) VALUES(NEW.user_id,NEW.zone_id) ON CONFLICT DO NOTHING;
 IF NEW.companion_mineral_at IS NULL AND (FOUND OR processed_after<=processed_before) THEN RETURN NEW; END IF;
 SELECT n.remainder INTO STRICT carried FROM public.kq_bed_companion_nitrogen n
  WHERE n.user_id=NEW.user_id AND n.zone_id=NEW.zone_id FOR UPDATE;
 available_units:=carried+greatest(0,processed_after-processed_before);
 credit:=available_units/divisor;
 IF NEW.companion_mineral_at IS NOT NULL THEN
  book:=public.kq_companion_organic_v2(NEW.companion_state->'organicV2',NEW.companion_state->'plants',
   coalesce((NEW.companion_state->>'fresh')::int,0)+coalesce((NEW.companion_state->>'fragments')::int,0),
   processed_after,'[]',true);
  account:=OLD.companion_state->'organicAccountV2';
  funded:=coalesce((account->>'purchased')::bigint,0)+greatest(0,
    coalesce((NEW.resource_ledger#>>'{companionUptake,n}')::bigint,0)
   -coalesce((OLD.resource_ledger#>>'{companionUptake,n}')::bigint,0));
  total_returned:=coalesce((account->>'returned')::bigint,0);
  matured:=coalesce((account->>'matured')::bigint,0)+credit;
  credit:=greatest(0,least(matured,funded,(book->>'processedN')::bigint/1000)-total_returned);
  NEW.companion_state:=NEW.companion_state||jsonb_build_object('organicV2',book,
   'organicAccountV2',jsonb_build_object('purchased',funded,'returned',total_returned+credit,'matured',matured));
 END IF;
 NEW.nitrogen_sealed:=NEW.nitrogen_sealed+credit;
 UPDATE public.kq_bed_companion_nitrogen SET credited=credited+credit,remainder=mod(available_units,divisor)::int
  WHERE user_id=NEW.user_id AND zone_id=NEW.zone_id;
 RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION
 public.kq_companion_funding_v2(jsonb,jsonb,jsonb,jsonb,boolean),
 public.kq_companion_limit_mass_v2(jsonb,jsonb,jsonb),
 public.kq_companion_organic_v2(jsonb,jsonb,int,bigint,jsonb,boolean),
 public.kq_bed_companion_nitrogen_checkpoint(),
 public.kq_bed_companion_project(jsonb,timestamptz,public.kq_living_beds),
 public.kq_settle_companion_minerals_v1(uuid,text,timestamptz,integer,uuid)
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
