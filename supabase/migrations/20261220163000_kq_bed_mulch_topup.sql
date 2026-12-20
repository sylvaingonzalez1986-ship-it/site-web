BEGIN;
SET LOCAL lock_timeout='5s';

-- One original cover, at most its own quantity again over its lifetime.
-- Whole percentages of a game layer, never a real application rate.
-- An unopened unit covers 1 m². Keep the unspent part of an opened unit
-- alongside the existing whole stock. Older actions still spend whole units.
ALTER TABLE public.kq_bed_mulch_stock ADD COLUMN loose smallint NOT NULL DEFAULT 0
 CHECK(loose BETWEEN 0 AND 99);

CREATE FUNCTION public.kq_mulch_topups_valid(parts jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 SELECT count(*) BETWEEN 1 AND 100 AND sum((part->>'percent')::int)<=100
  AND bool_and(coalesce((part->>'percent')::int BETWEEN 1 AND 100
   AND (part->>'work')::int BETWEEN 0 AND 1000000 AND jsonb_typeof(part->'at')='string',false))
 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(parts)='array' THEN parts END) part
$$;

-- No backfill. NULL keeps every old deposit, resource cursor and receipt.
-- A root or harvest can now recognise up to two layers' worth of surface N.
ALTER TABLE public.kq_living_beds
 ADD COLUMN mulch_topups jsonb,
 ADD CONSTRAINT kq_mulch_topups_bound CHECK(mulch_topups IS NULL OR
  (mulch_code IS NOT NULL AND mulch_code<>'jute' AND mulch_reactive AND mulch_nutrient_tracked
   AND public.kq_mulch_topups_valid(mulch_topups))),
 DROP CONSTRAINT kq_living_beds_nitrogen_floor_check,
 ADD CONSTRAINT kq_living_beds_nitrogen_floor_check CHECK(nitrogen_floor BETWEEN 0 AND
  CASE WHEN mulch_topups IS NULL THEN 9 ELSE 18 END);

-- Project the same six-hour samples as kq_bed_reactive_mulch_fraction,
-- BEFORE clamping to one layer. Each addition starts at the actual work
-- counter, including after the initial layer has finished. No wall-time gain.
CREATE FUNCTION public.kq_bed_mulch_work_at(b public.kq_living_beds,p_at timestamptz)
RETURNS int LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE h public.kq_bed_habitat_history; r public.kq_runs;
BEGIN
 IF b.mulch_since IS NULL OR b.mulch_since>=p_at THEN RETURN 0; END IF;
 SELECT * INTO h FROM public.kq_bed_habitat_history WHERE user_id=b.user_id AND zone_id=b.zone_id;
 IF NOT FOUND THEN RETURN 0; END IF;
 IF h.closed_at IS NULL THEN
  IF b.active_run IS DISTINCT FROM h.run_id THEN RETURN 0; END IF;
  SELECT * INTO r FROM public.kq_runs WHERE id=h.run_id AND user_id=b.user_id AND warehouse_zone_id=b.zone_id
   AND campaign_id IS NULL AND status='active';
  IF FOUND THEN h:=public.kq_bed_habitat_project(h,r,coalesce((b.mix#>>'{profile,air}')::int,50),p_at); END IF;
 ELSE
  h:=public.kq_bed_rest_project(h,b,p_at);
 END IF;
 IF h.mulch_work_since IS DISTINCT FROM b.mulch_since OR h.mulch_work_code IS DISTINCT FROM b.mulch_code THEN RETURN 0; END IF;
 RETURN h.mulch_work;
END $$;

CREATE FUNCTION public.kq_bed_mulch_parts(b public.kq_living_beds,p_at timestamptz)
RETURNS TABLE(original boolean,share numeric,progress numeric)
LANGUAGE plpgsql STABLE ROWS 4 SET search_path='' AS $$
DECLARE cut timestamptz:=public.rpc_kq_game_clock_cutover(); budget numeric; work int;
BEGIN
 IF NOT b.mulch_reactive THEN
  RETURN QUERY SELECT true,1::numeric,least(1,greatest(0,public.kq_game_elapsed_seconds(b.mulch_since,p_at,cut)/
   nullif(public.kq_game_elapsed_seconds(b.mulch_since,coalesce(b.mulch_breakdown_until,b.mulch_until),cut),0)));
  RETURN;
 END IF;
 budget:=public.kq_game_elapsed_seconds(b.mulch_since,b.mulch_until,cut)*.80;
 work:=public.kq_bed_mulch_work_at(b,p_at);
 RETURN QUERY SELECT true,1::numeric,CASE WHEN budget>0 THEN least(1,work*5400::numeric/budget) ELSE 0 END
 UNION ALL
 SELECT false,(part->>'percent')::numeric/100,
  CASE WHEN budget>0 AND (part->>'at')::timestamptz<p_at
   THEN least(1,greatest(0,work-(part->>'work')::int)*5400::numeric/budget) ELSE 0 END
 FROM jsonb_array_elements(b.mulch_topups) part
 WHERE (part->>'at')::timestamptz<=p_at;
END $$;

CREATE OR REPLACE FUNCTION public.kq_bed_reactive_mulch_fraction(b public.kq_living_beds,p_at timestamptz)
RETURNS numeric LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT progress FROM public.kq_bed_mulch_parts(b,p_at) WHERE original
$$;

-- Preserve the original curve and its rounding exactly. Pool only fractions
-- of the additional material before rounding down. All downstream consumers
-- (including removal, N settlement and P/K observedReturn) see ONE cumulative
-- release, never a refreshed deposit or a second mineral balance.
CREATE OR REPLACE FUNCTION public.kq_bed_mulch_release(b public.kq_living_beds,p_at timestamptz)
RETURNS jsonb LANGUAGE sql STABLE STRICT SET search_path='' AS $$
 WITH parts AS (
  SELECT x.*,q.original,q.share,q.progress AS t
  FROM public.kq_mulch_nutrient_profile(b.mulch_code) x
  CROSS JOIN public.kq_bed_mulch_parts(b,p_at) q
  WHERE b.mulch_nutrient_tracked AND b.mulch_code<>'jute'
 ), portions AS (
  SELECT original,(100*sum(share))::int AS pct,floor(sum(100*share*power(t,shape)))::int AS decayed,
   floor(sum(share*n*power(greatest(0,(t-.15)/.85),shape)))::int AS n,
   floor(sum(share*p*power(greatest(0,(t-.10)/.90),shape)))::int AS p,
   floor(sum(share*k*power(t,CASE WHEN b.mulch_code IN ('straw','leaves') THEN shape*.45 ELSE shape END)))::int AS k,
   floor(sum(share*n))::int AS max_n,floor(sum(share*p))::int AS max_p,floor(sum(share*k))::int AS max_k
  FROM parts GROUP BY original
 )
 SELECT jsonb_build_object('decomposedPercent',max(decayed) FILTER(WHERE original),'reactive',b.mulch_reactive,
  'released',jsonb_build_object('n',sum(n),'p',sum(p),'k',sum(k)),
  'remaining',jsonb_build_object('n',sum(max_n-n),'p',sum(max_p-p),'k',sum(max_k-k)))
  || CASE WHEN b.mulch_topups IS NULL THEN '{}'::jsonb ELSE
   jsonb_build_object('addedPercent',sum(pct)-100,'remainingPercent',sum(pct-decayed)) END
 FROM portions HAVING count(*)>0
$$;

CREATE OR REPLACE FUNCTION public.kq_bed_mulch_matter(b public.kq_living_beds,p_at timestamptz) RETURNS int
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT least(4,b.mulch_matter+coalesce((SELECT CASE WHEN b.mulch_reactive THEN
  (SELECT sum(earned)::int FROM (
    SELECT floor(sum(m.matter*q.share*power(q.progress,x.shape))) AS earned
    FROM public.kq_bed_mulch_parts(b,p_at) q GROUP BY q.original
   ) parts)
  ELSE least(m.matter,greatest(0,floor(m.matter*extract(epoch FROM p_at-b.mulch_since)/
     extract(epoch FROM coalesce(b.mulch_breakdown_until,b.mulch_until)-b.mulch_since))::int)) END
  FROM public.kq_bed_mulch_options() m
  LEFT JOIN public.kq_mulch_nutrient_profile(b.mulch_code) x ON true WHERE m.code=b.mulch_code),0))
$$;

-- The snapshot and the locked write use the same offer. Source prices and
-- work are the existing per-unit rules. For example, filling a 40% gap on
-- 1 m² from a new unit leaves 0.60 m² in stock, usable on another visit.
CREATE FUNCTION public.kq_bed_mulch_topup_quote(b public.kq_living_beds,layer jsonb,p_at timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE m record; left_pct int; added int; amount int; units int; reason text; offers jsonb;
BEGIN
 IF NOT b.mulch_reactive OR NOT b.mulch_nutrient_tracked OR b.mulch_code IS NULL
  OR b.mulch_code='jute' OR layer->>'decomposedPercent' IS NULL THEN RETURN NULL; END IF;
 SELECT * INTO m FROM public.kq_bed_mulch_options() WHERE code=b.mulch_code;
 IF NOT FOUND THEN RETURN NULL; END IF;
 left_pct:=coalesce((layer->>'remainingPercent')::int,100-(layer->>'decomposedPercent')::int);
 added:=coalesce((layer->>'addedPercent')::int,0);
 amount:=least(100-left_pct,100-added);
 reason:=CASE WHEN b.care_due THEN 'care' WHEN b.mulch_until<=p_at THEN 'expired'
  WHEN added>=100 THEN 'limit' WHEN amount<=0 THEN 'full' END;
 IF reason IS NOT NULL THEN
  RETURN jsonb_build_object('remainingPercent',left_pct,'addedPercent',added,'reason',reason);
 END IF;
 units:=(b.area*amount+99)/100;
 SELECT jsonb_object_agg(source,jsonb_build_object('cents',CASE WHEN source='buy' THEN m.cents*units ELSE 0 END,
  'minutes',public.kq_bed_mulch_work(m.collect_minutes,units,source,false))) INTO offers
 FROM unnest(ARRAY['stock','buy','collect']) source WHERE source='stock'
  OR (source='buy' AND m.cents IS NOT NULL) OR (source='collect' AND m.collect_minutes IS NOT NULL);
 RETURN jsonb_build_object('remainingPercent',left_pct,'addedPercent',added,'percent',amount,
  'quantity',b.area*amount/100::numeric,'units',units,'offers',offers);
END $$;

-- Extend only the effective definitions. Abort instead of silently missing
-- a boundary if another migration has changed one of the target functions.
DO $apply$
DECLARE fn regprocedure; body text; needle text; replacement text;
BEGIN
 FOR fn,needle,replacement IN SELECT * FROM (VALUES
 ('public.kq_living_bed_snapshot_before_companions(uuid)'::regprocedure,
  'jsonb_object_agg(s.code,s.units)', 'jsonb_object_agg(s.code,s.units+s.loose/100::numeric)'),
 ('public.kq_living_bed_snapshot_before_companions(uuid)'::regprocedure,
  $s$'mulchNutrients',n.nutrients,$s$,
  $s$'mulchNutrients',n.nutrients,'mulchTopUp',public.kq_bed_mulch_topup_quote(b,n.nutrients->'layer',statement_timestamp()),$s$),
 ('public.kq_bed_mulch_nutrient_checkpoint()'::regprocedure,
  'NEW.mulch_nutrient_tracked:=','NEW.mulch_topups:=NULL; NEW.mulch_nutrient_tracked:='),
 ('public.kq_bed_gallery_before_care()'::regprocedure,
  'OLD.topdress_since,OLD.mulch_code,','OLD.topdress_since,OLD.mulch_topups,OLD.mulch_code,'),
 ('public.kq_bed_gallery_before_care()'::regprocedure,
  'NEW.topdress_since,NEW.mulch_code,','NEW.topdress_since,NEW.mulch_topups,NEW.mulch_code,'),
 ('public.kq_bed_gallery_before_care()'::regprocedure,
  'CASE WHEN NEW.topdress_since IS DISTINCT FROM OLD.topdress_since',
  $s$CASE WHEN NEW.mulch_topups IS NOT NULL AND NEW.mulch_topups IS DISTINCT FROM OLD.mulch_topups
    THEN (NEW.mulch_topups->-1->>'at')::timestamptz WHEN NEW.topdress_since IS DISTINCT FROM OLD.topdress_since$s$),
 ('public.kq_bed_rest_before_change()'::regprocedure,
  'OLD.topdress_since,OLD.mulch_code,','OLD.topdress_since,OLD.mulch_topups,OLD.mulch_code,'),
 ('public.kq_bed_rest_before_change()'::regprocedure,
  'NEW.topdress_since,NEW.mulch_code,','NEW.topdress_since,NEW.mulch_topups,NEW.mulch_code,'),
 ('public.kq_bed_rest_before_change()'::regprocedure,
  'THEN PERFORM public.kq_bed_rest_checkpoint(OLD,',
  $s$THEN
   IF NEW.mulch_topups IS NOT NULL AND NEW.mulch_topups IS DISTINCT FROM OLD.mulch_topups THEN
    PERFORM public.kq_bed_rest_checkpoint(OLD,(NEW.mulch_topups->-1->>'at')::timestamptz);
    RETURN NEW;
   END IF;
   PERFORM public.kq_bed_rest_checkpoint(OLD,$s$),
 -- Carbon enters the existing food web once, on a later sample. Accumulate
 -- shares before flooring so splitting purchases cannot increase the dose.
 ('public.kq_bed_feed(public.kq_bed_habitat_history,public.kq_living_beds,timestamptz,boolean,int)'::regprocedure,
  $s$v:=v||jsonb_build_object('coverAt',b.mulch_since);$s$,
  $s$v:=(v-'topupC')||jsonb_build_object('coverAt',b.mulch_since);
 END IF;
 IF b.mulch_topups IS NOT NULL THEN
  DECLARE topup_c int;
  BEGIN
   SELECT 480*coalesce(sum((part->>'percent')::int),0)/100 INTO topup_c
   FROM jsonb_array_elements(b.mulch_topups) part WHERE (part->>'at')::timestamptz<litter_at;
   IF topup_c>coalesce((v->>'topupC')::int,0) THEN
    addition:=addition+topup_c-coalesce((v->>'topupC')::int,0);
    v:=v||jsonb_build_object('topupC',topup_c);
   END IF;
  END;$s$),
 ('public.kq_bed_habitat_summary(public.kq_living_beds,timestamptz)'::regprocedure,
  $s$'coverAt','depositAt'$s$,$s$'coverAt','topupC','depositAt'$s$),
 ('public.kq_bed_log_receipt()'::regprocedure,
  $s$WHEN 'bed-mulch-remove' THEN$s$,
  $s$WHEN 'bed-mulch-topup' THEN k:='mulch-topup'; detail:=NEW.command->>'material';
  WHEN 'bed-mulch-remove' THEN$s$)
 ) changes(f,a,z)
 LOOP
  body:=pg_get_functiondef(fn);
  IF length(body)-length(replace(body,needle,''))<>length(needle)
   THEN RAISE EXCEPTION 'kq_mulch_topup_drift: % / %',fn,needle; END IF;
  EXECUTE replace(body,needle,replacement);
 END LOOP;
END $apply$;

ALTER FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) RENAME TO kq_medium_before_mulch_topup;
CREATE FUNCTION public.rpc_kq_medium(p_user_id uuid,p_request_key uuid,p_command jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 z text:=p_command->>'zoneId'; origin text:=p_command->>'origin';
 prior jsonb; b public.kq_living_beds; r public.kq_runs; at_time timestamptz;
 quote jsonb; offer jsonb; cost bigint; minutes int; budget bigint; amount int; spare int; work int;
BEGIN
 IF p_command->>'action' IS DISTINCT FROM 'bed-mulch-topup' THEN
  RETURN public.kq_medium_before_mulch_topup(p_user_id,p_request_key,p_command);
 END IF;
 IF p_user_id IS NULL OR p_request_key IS NULL OR jsonb_typeof(p_command->'zoneId') IS DISTINCT FROM 'string'
  OR length(z) NOT BETWEEN 1 AND 80
  OR origin IS NULL OR origin NOT IN ('stock','buy','collect')
  OR p_command-ARRAY['action','zoneId','material','origin','expectedRevision','expectedSince',
    'expectedArea','expectedPercent','expectedCents','expectedMinutes']<>'{}'::jsonb
  THEN RAISE EXCEPTION 'kq_medium_invalid'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 SELECT command INTO prior FROM public.kq_medium_receipts WHERE user_id=p_user_id AND request_key=p_request_key;
 IF FOUND THEN
  IF prior IS DISTINCT FROM p_command THEN RAISE EXCEPTION 'kq_medium_replay'; END IF;
  RETURN public.kq_medium_before_mulch_topup(p_user_id,NULL,NULL);
 END IF;

 -- Same lock order and active-culture restrictions as surface care.
 SELECT cash_cents INTO budget FROM public.kq_equipment_wallets WHERE user_id=p_user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'kq_medium_profile'; END IF;
 PERFORM 1 FROM public.kq_staff_accounts WHERE user_id=p_user_id FOR UPDATE;
 SELECT rr.* INTO r FROM public.kq_runs rr
 JOIN public.kq_living_beds bb ON bb.active_run=rr.id AND bb.user_id=rr.user_id AND bb.zone_id=rr.warehouse_zone_id
 WHERE bb.user_id=p_user_id AND bb.zone_id=z AND rr.campaign_id IS NULL AND rr.status='active'
  AND coalesce((rr.state->>'stageIndex')::int,0)<5
  AND NOT coalesce((rr.state->>'cultureDead')::boolean,false) AND rr.state->>'phase' IS DISTINCT FROM 'complete'
 FOR UPDATE OF rr;
 SELECT * INTO b FROM public.kq_living_beds WHERE user_id=p_user_id AND zone_id=z FOR UPDATE;
 IF NOT FOUND OR NOT EXISTS(SELECT FROM public.kq_warehouse_layouts w
   WHERE w.user_id=p_user_id AND public.kq_living_bed_installed(w.state,z,b.area))
  THEN RAISE EXCEPTION 'kq_bed_unavailable'; END IF;
 PERFORM 1 FROM public.kq_bed_habitat_history WHERE user_id=p_user_id AND zone_id=z
  AND ((b.active_run IS NULL AND closed_at IS NOT NULL) OR (run_id=b.active_run AND closed_at IS NULL)) FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'kq_bed_plan_changed'; END IF;
 at_time:=clock_timestamp();
 IF p_command->'expectedRevision' IS DISTINCT FROM to_jsonb(b.revision)
  OR p_command->'expectedArea' IS DISTINCT FROM to_jsonb(b.area)
  OR (b.active_run IS NOT NULL AND (r.id IS DISTINCT FROM b.active_run OR r.warehouse_water_at>at_time))
  OR (b.mulch_topups->-1->>'at')::timestamptz>at_time
  THEN RAISE EXCEPTION 'kq_bed_plan_changed'; END IF;
 IF b.mulch_code IS NULL OR p_command->>'material' IS DISTINCT FROM b.mulch_code
  OR p_command->'expectedSince' IS DISTINCT FROM to_jsonb(b.mulch_since)
  THEN RAISE EXCEPTION 'kq_bed_mulch_changed'; END IF;
 -- A late opening still samples the old habitat at its effective deadline.
 -- Leave the cursor untouched until the culture settlement has caught up.
 IF b.active_run IS NOT NULL AND EXISTS(
  SELECT FROM jsonb_array_elements(r.state#>'{cultureCycle,events}') WITH ORDINALITY AS e(value,ord)
  LEFT JOIN LATERAL public.kq_culture_event_window(r.state->'cultureCycle',(e.ord-1)::int) w ON true
  WHERE e.ord<=4 AND e.value->>'status'='upcoming' AND (w.open_at IS NULL OR w.open_at<=at_time)
 ) THEN RAISE EXCEPTION 'kq_bed_mulch_root_pending'; END IF;
 quote:=public.kq_bed_mulch_topup_quote(b,public.kq_bed_mulch_release(b,at_time),at_time);
 IF quote->>'reason'='full' THEN RAISE EXCEPTION 'kq_bed_mulch_full'; END IF;
 IF quote IS NULL OR quote ? 'reason' THEN RAISE EXCEPTION 'kq_bed_mulch_unavailable'; END IF;
 IF p_command->'expectedPercent' IS DISTINCT FROM quote->'percent'
  THEN RAISE EXCEPTION 'kq_bed_mulch_changed'; END IF;
 offer:=quote->'offers'->origin;
 IF offer IS NULL THEN RAISE EXCEPTION 'kq_bed_mulch_origin'; END IF;
 IF p_command->'expectedCents' IS DISTINCT FROM offer->'cents'
  OR p_command->'expectedMinutes' IS DISTINCT FROM offer->'minutes' THEN RAISE EXCEPTION 'kq_medium_price'; END IF;
 cost:=(offer->>'cents')::bigint; minutes:=(offer->>'minutes')::int;
 IF minutes>720 THEN RAISE EXCEPTION 'player_work_exhausted'; END IF;
 IF budget<cost THEN RAISE EXCEPTION 'kq_medium_cash'; END IF;
 amount:=(quote->>'percent')::int;
 work:=public.kq_bed_mulch_work_at(b,at_time);
 PERFORM public.kq_player_work_charge(p_user_id,minutes::numeric/60);
 IF origin='stock' THEN
  UPDATE public.kq_bed_mulch_stock SET
   units=(units*100::bigint+loose-b.area*amount)/100,loose=(units*100::bigint+loose-b.area*amount)%100
  WHERE user_id=p_user_id AND code=b.mulch_code AND units*100::bigint+loose>=b.area*amount;
  IF NOT FOUND THEN RAISE EXCEPTION 'kq_medium_stock'; END IF;
 ELSE
  spare:=(quote->>'units')::int*100-b.area*amount;
  IF spare>0 THEN
   INSERT INTO public.kq_bed_mulch_stock AS s(user_id,code,units,loose) VALUES(p_user_id,b.mulch_code,0,spare)
   ON CONFLICT(user_id,code) DO UPDATE SET units=s.units+(s.loose+excluded.loose)/100,loose=(s.loose+excluded.loose)%100;
  END IF;
 END IF;
 IF cost>0 THEN
  PERFORM public.kq_treasury_initialize(p_user_id);
  UPDATE public.kq_equipment_wallets SET cash_cents=cash_cents-cost,updated_at=at_time WHERE user_id=p_user_id;
  PERFORM public.kq_treasury_pair(p_user_id,'culture-input','warehouse-mulch:'||p_request_key::text,
    at_time,'expense_other','suspense',cost,'Complément de paillage · prix de jeu');
 END IF;
 -- Evaluate against the old habitat before either active or resting BEFORE
 -- trigger moves it. Keep mineralIntervals for the normal settlement only.
 UPDATE public.kq_living_beds SET revision=revision+1,
  companion_state=public.kq_bed_companion_project(b.companion_state,at_time,b),
  mulch_topups=coalesce(b.mulch_topups,'[]')||jsonb_build_array(
    jsonb_build_object('at',at_time,'work',work,'percent',amount))
 WHERE user_id=p_user_id AND zone_id=z;
 INSERT INTO public.kq_medium_receipts VALUES(p_user_id,p_request_key,p_command);
 RETURN public.kq_medium_before_mulch_topup(p_user_id,NULL,NULL);
END $$;

REVOKE ALL ON FUNCTION public.kq_mulch_topups_valid(jsonb),
 public.kq_bed_mulch_work_at(public.kq_living_beds,timestamptz),
 public.kq_bed_mulch_parts(public.kq_living_beds,timestamptz),
 public.kq_bed_reactive_mulch_fraction(public.kq_living_beds,timestamptz),
 public.kq_bed_mulch_release(public.kq_living_beds,timestamptz),
 public.kq_bed_mulch_matter(public.kq_living_beds,timestamptz),
 public.kq_bed_mulch_topup_quote(public.kq_living_beds,jsonb,timestamptz),
 public.kq_medium_before_mulch_topup(uuid,uuid,jsonb),public.rpc_kq_medium(uuid,uuid,jsonb)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
