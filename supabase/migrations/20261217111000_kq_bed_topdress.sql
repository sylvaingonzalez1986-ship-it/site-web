BEGIN;
SET LOCAL lock_timeout='5s';

-- One independent organic deposit. Its game-age curve does not alter cover,
-- evaporation or its ecology cursor. Historical release totals are conserved.
-- No ADD COLUMN defaults: deployed functions use defaults of this composite
-- type. PostgreSQL rejects the table rewrite/missing-value path. Old beds
-- retain NULLs; the first real deposit initializes the full tuple.
ALTER TABLE public.kq_living_beds
 ADD COLUMN topdress_code text CHECK(topdress_code IN ('kitchen-compost','garden-greens','coffee-compost',
   'terralba-alfalfa','terralba-nettle','terralba-horsetail','terralba-comfrey')),
 ADD COLUMN topdress_since timestamptz,
 ADD COLUMN topdress_until timestamptz,
 ADD COLUMN topdress_n_sealed smallint CHECK(topdress_n_sealed BETWEEN 0 AND 9),
 ADD COLUMN topdress_returned_n bigint CHECK(topdress_returned_n>=0),
 ADD COLUMN topdress_returned_p bigint CHECK(topdress_returned_p>=0),
 ADD COLUMN topdress_returned_k bigint CHECK(topdress_returned_k>=0),
 ADD CONSTRAINT kq_bed_topdress_layer CHECK(
 (topdress_code IS NULL AND topdress_since IS NULL AND topdress_until IS NULL
  AND topdress_n_sealed IS NULL AND topdress_returned_n IS NULL AND topdress_returned_p IS NULL AND topdress_returned_k IS NULL)
 OR (topdress_code IS NOT NULL AND topdress_since IS NOT NULL AND topdress_until IS NOT NULL AND topdress_until>topdress_since
  AND topdress_n_sealed IS NOT NULL AND topdress_returned_n IS NOT NULL AND topdress_returned_p IS NOT NULL AND topdress_returned_k IS NOT NULL));

CREATE FUNCTION public.kq_bed_topdress_layer(b public.kq_living_beds,p_at timestamptz)
RETURNS jsonb LANGUAGE sql STABLE STRICT SET search_path='' AS $$
 WITH timing AS (
  SELECT x.*,least(1,greatest(0, public.kq_game_elapsed_seconds(b.topdress_since,p_at,c.cutover) /
    nullif(public.kq_game_elapsed_seconds(b.topdress_since,b.topdress_until,c.cutover),0))) AS t
  FROM public.kq_mulch_nutrient_profile(b.topdress_code) x
  CROSS JOIN (SELECT public.rpc_kq_game_clock_cutover() cutover) c
  WHERE b.topdress_since IS NOT NULL
 ), release AS (
  SELECT floor(100*power(t,shape))::int AS pct,
   floor(n*power(greatest(0,(t-.15)/.85),shape))::int AS n,
   floor(p*power(greatest(0,(t-.10)/.90),shape))::int AS p,
   floor(k*power(t,shape))::int AS k,
   n AS max_n,p AS max_p,k AS max_k
  FROM timing
 )
 SELECT jsonb_build_object('decomposedPercent',r.pct,'released',jsonb_build_object('n',r.n,'p',r.p,'k',r.k),
  'remaining',jsonb_build_object('n',r.max_n-r.n,'p',r.max_p-r.p,'k',r.max_k-r.k))
 FROM release r
$$;

CREATE OR REPLACE FUNCTION public.kq_bed_mulch_nutrients(b public.kq_living_beds,p_at timestamptz)
RETURNS jsonb LANGUAGE sql STABLE STRICT SET search_path='' AS $$
 SELECT jsonb_build_object('layer',layer,'topdressLayer',topdress,
   'returned',jsonb_build_object(
    'n',b.mulch_n_returned+coalesce(b.topdress_returned_n,0)+coalesce((layer#>>'{released,n}')::int,0)+coalesce((topdress#>>'{released,n}')::int,0),
    'p',b.mulch_p_returned+coalesce(b.topdress_returned_p,0)+coalesce((layer#>>'{released,p}')::int,0)+coalesce((topdress#>>'{released,p}')::int,0),
    'k',b.mulch_k_returned+coalesce(b.topdress_returned_k,0)+coalesce((layer#>>'{released,k}')::int,0)+coalesce((topdress#>>'{released,k}')::int,0)))
 FROM (SELECT public.kq_bed_mulch_release(b,p_at) layer,public.kq_bed_topdress_layer(b,p_at) topdress OFFSET 0) q
$$;

CREATE OR REPLACE FUNCTION public.kq_bed_nitrogen(b public.kq_living_beds,nutrients jsonb)
RETURNS jsonb LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 SELECT jsonb_build_object('released',q.total,'available',q.total-b.nitrogen_absorbed,
  'absorbed',b.nitrogen_absorbed,'threshold',12,'lastSaved',b.nitrogen_last_saved,
  'tracking',b.nitrogen_tracking OR b.topdress_code IS NOT NULL)
 FROM (SELECT b.nitrogen_sealed+CASE WHEN b.nitrogen_tracking THEN
    greatest(b.nitrogen_floor,coalesce((nutrients#>>'{layer,released,n}')::int,0)) ELSE 0 END
    +greatest(0,coalesce((nutrients#>>'{topdressLayer,released,n}')::int,0)-coalesce(b.topdress_n_sealed,0)) AS total) q
$$;

-- A second deposit is only allowed once the first is fully transformed. This
-- lets us collapse its lifetime totals without collecting unearned points.
-- Backdated checkpoints cannot read consolidated totals from a newer deposit.
DO $apply$
DECLARE body text; a text; b text; target text;
BEGIN
 FOR target,a,b IN SELECT * FROM (VALUES
 ('public.kq_root_nitrogen_checkpoint()', 'soil_budget jsonb;', 'soil_budget jsonb; nutrients jsonb; seal_topdress int;'),
 ('public.kq_root_nitrogen_checkpoint()', 'AND (bed.mulch_since IS NULL OR bed.mulch_since<=anchor)',
   'AND (bed.mulch_since IS NULL OR bed.mulch_since<=anchor) AND (bed.topdress_since IS NULL OR bed.topdress_since<=anchor)'),
 ('public.kq_root_nitrogen_checkpoint()', 'soil_budget:=public.kq_bed_nitrogen(bed,public.kq_bed_mulch_nutrients(bed,anchor));',
   'nutrients:=public.kq_bed_mulch_nutrients(bed,anchor); soil_budget:=public.kq_bed_nitrogen(bed,nutrients);'),
 ('public.kq_root_nitrogen_checkpoint()', 'SET nitrogen_absorbed=bed.nitrogen_absorbed+soil_taken,', $sql$
       SET nitrogen_absorbed=bed.nitrogen_absorbed+soil_taken,
           nitrogen_sealed=bed.nitrogen_sealed+seal_topdress,
           topdress_n_sealed=bed.topdress_n_sealed+seal_topdress,$sql$),
 ('public.kq_root_nitrogen_checkpoint()', 'UPDATE public.kq_living_beds', $sql$
      seal_topdress:=least(soil_taken,greatest(0,coalesce((nutrients#>>'{topdressLayer,released,n}')::int,0)-coalesce(bed.topdress_n_sealed,0)));
      UPDATE public.kq_living_beds$sql$),
 ('public.kq_root_nitrogen_checkpoint()', 'bed.nitrogen_absorbed+soil_taken-bed.nitrogen_sealed)',
   'bed.nitrogen_absorbed+soil_taken-bed.nitrogen_sealed-seal_topdress)'),
 ('public.kq_root_pk_checkpoint()', 'OR b.mulch_since>t THEN', 'OR b.mulch_since>t OR b.topdress_since>t THEN'),
 ('public.kq_bed_nitrogen_settle()', 'DECLARE frozen bigint; cost int; delta int;', 'DECLARE frozen bigint; cut_at timestamptz; cut_topdress int; cost int; delta int;'),
 ('public.kq_bed_nitrogen_settle()', 'SELECT h.nitrogen_cut_total INTO frozen', 'SELECT h.nitrogen_cut_total,h.closed_at INTO frozen,cut_at'),
 ('public.kq_bed_nitrogen_settle()', 'NEW.nitrogen_floor:=greatest(NEW.nitrogen_floor,frozen-NEW.nitrogen_sealed);', $sql$
  cut_topdress:=greatest(0,coalesce((public.kq_bed_topdress_layer(OLD,cut_at)#>>'{released,n}')::int,0)-coalesce(OLD.topdress_n_sealed,0));
  NEW.nitrogen_sealed:=NEW.nitrogen_sealed+cut_topdress;
  IF cut_topdress>0 THEN NEW.topdress_n_sealed:=NEW.topdress_n_sealed+cut_topdress; END IF;
  NEW.nitrogen_floor:=greatest(NEW.nitrogen_floor,frozen-NEW.nitrogen_sealed);$sql$)
 ) AS edits(fn,search,repl)
 LOOP
  body:=pg_get_functiondef(target::regprocedure);
  IF length(body)-length(replace(body,a,''))<>length(a) THEN RAISE EXCEPTION 'kq_topdress_drift: % / %',target,a; END IF;
  EXECUTE replace(body,a,b);
 END LOOP;
END $apply$;

ALTER FUNCTION public.kq_living_bed_snapshot(uuid) RENAME TO kq_living_bed_snapshot_before_topdress;
CREATE FUNCTION public.kq_living_bed_snapshot(p_user uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE base jsonb:=public.kq_living_bed_snapshot_before_topdress(p_user); b record; layer jsonb;
BEGIN
 FOR b IN SELECT zone_id,topdress_code,topdress_since FROM public.kq_living_beds WHERE user_id=p_user LOOP
  IF NOT coalesce((base->'beds') ? b.zone_id,false) THEN CONTINUE; END IF;
  layer:=base#>ARRAY['beds',b.zone_id,'mulchNutrients','topdressLayer'];
  base:=base #- ARRAY['beds',b.zone_id,'mulchNutrients','topdressLayer'];
  base:=jsonb_set(base,ARRAY['beds',b.zone_id,'topdress'],CASE WHEN b.topdress_code IS NULL THEN 'null'::jsonb
   ELSE jsonb_build_object('code',b.topdress_code,'since',b.topdress_since,'layer',layer) END);
 END LOOP;
 RETURN jsonb_set(base,'{topdressAvailable}','true'::jsonb);
END $$;

ALTER FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) RENAME TO kq_medium_before_topdress;
CREATE FUNCTION public.rpc_kq_medium(p_user_id uuid,p_request_key uuid,p_command jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 z text:=p_command->>'zoneId'; origin text:=p_command->>'origin'; material text:=p_command->>'material';
 b public.kq_living_beds; r public.kq_runs; m record; work int; cash bigint; budget bigint;
 original jsonb; at_time timestamptz; release jsonb; duration int; fauna jsonb;
BEGIN
 IF p_command->>'action' IS DISTINCT FROM 'bed-topdress' THEN
  RETURN public.kq_medium_before_topdress(p_user_id,p_request_key,p_command);
 END IF;
 IF p_user_id IS NULL OR p_request_key IS NULL OR z IS NULL OR length(z) NOT BETWEEN 1 AND 80
  OR p_command-ARRAY['action','zoneId','expectedRevision','material','origin','expectedCents','expectedMinutes']<>'{}'::jsonb
  THEN RAISE EXCEPTION 'kq_medium_invalid'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 SELECT command INTO original FROM public.kq_medium_receipts WHERE user_id=p_user_id AND request_key=p_request_key;
 IF FOUND THEN
  IF original IS DISTINCT FROM p_command THEN RAISE EXCEPTION 'kq_medium_replay'; END IF;
  RETURN public.kq_medium_before_topdress(p_user_id,NULL,NULL);
 END IF;
 SELECT cash_cents INTO budget FROM public.kq_equipment_wallets WHERE user_id=p_user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'kq_medium_profile'; END IF;
 PERFORM 1 FROM public.kq_staff_accounts WHERE user_id=p_user_id FOR UPDATE;
 SELECT rr.* INTO r FROM public.kq_runs rr
 JOIN public.kq_living_beds bb ON bb.active_run=rr.id AND bb.user_id=rr.user_id AND bb.zone_id=rr.warehouse_zone_id
 WHERE bb.user_id=p_user_id AND bb.zone_id=z AND rr.campaign_id IS NULL AND rr.status='active'
 AND coalesce((rr.state->>'stageIndex')::int,0)<5
 AND rr.state->>'cultureDead' IS DISTINCT FROM 'true' AND rr.state->>'phase' IS DISTINCT FROM 'complete'
 FOR UPDATE OF rr;
 SELECT * INTO b FROM public.kq_living_beds WHERE user_id=p_user_id AND zone_id=z FOR UPDATE;
 IF NOT FOUND OR NOT EXISTS(SELECT FROM public.kq_warehouse_layouts w
  WHERE w.user_id=p_user_id AND public.kq_living_bed_installed(w.state,z,b.area))
  THEN RAISE EXCEPTION 'kq_bed_unavailable'; END IF;
 at_time:=clock_timestamp();
 IF p_command->'expectedRevision' IS DISTINCT FROM to_jsonb(b.revision) OR b.care_due OR
  (b.active_run IS NOT NULL AND (r.id IS DISTINCT FROM b.active_run OR r.warehouse_water_at>at_time))
  THEN RAISE EXCEPTION 'kq_bed_plan_changed'; END IF;
 IF b.topdress_until>at_time THEN RAISE EXCEPTION 'kq_bed_topdress_present'; END IF;
 SELECT * INTO m FROM public.kq_bed_mulch_options() WHERE code=material AND code IN
  ('kitchen-compost','garden-greens','coffee-compost','terralba-alfalfa','terralba-nettle','terralba-horsetail','terralba-comfrey');
 IF NOT FOUND OR origin IS NULL OR origin NOT IN ('stock','buy','collect')
  OR (origin='collect' AND m.collect_minutes IS NULL) OR (origin='buy' AND m.cents IS NULL)
  THEN RAISE EXCEPTION 'kq_bed_mulch_origin'; END IF;
 work:=public.kq_bed_mulch_work(m.collect_minutes,b.area,origin,false);
 cash:=CASE WHEN origin='buy' THEN m.cents::bigint*b.area ELSE 0 END;
 IF p_command->'expectedCents' IS DISTINCT FROM to_jsonb(cash) OR p_command->'expectedMinutes' IS DISTINCT FROM to_jsonb(work)
  THEN RAISE EXCEPTION 'kq_medium_price'; END IF;
 IF work>720 THEN RAISE EXCEPTION 'player_work_exhausted'; END IF;
 IF budget<cash THEN RAISE EXCEPTION 'kq_medium_cash'; END IF;
 PERFORM public.kq_player_work_charge(p_user_id,work::numeric/60);
 IF origin='stock' THEN
  UPDATE public.kq_bed_mulch_stock SET units=units-b.area WHERE user_id=p_user_id AND code=material AND units>=b.area;
  IF NOT FOUND THEN RAISE EXCEPTION 'kq_medium_stock'; END IF;
 END IF;
 IF cash>0 THEN
  PERFORM public.kq_treasury_initialize(p_user_id);
  UPDATE public.kq_equipment_wallets SET cash_cents=cash_cents-cash,updated_at=at_time WHERE user_id=p_user_id;
  PERFORM public.kq_treasury_pair(p_user_id,'culture-input','warehouse-topdress:'||p_request_key::text,
    at_time,'expense_other','suspense',cash,'Apport de surface · prix de jeu');
 END IF;
 -- A present, active fauna population can speed the new layer, without
 -- attributing particular N/P/K points to any individual animal.
 fauna:=public.kq_bed_colony_benefits(b,at_time);
 duration:=CASE WHEN m.matter>0 AND fauna->>'mulchFast'='true'
  THEN ceil(m.days*.75)::int ELSE m.days END;
 release:=public.kq_bed_topdress_layer(b,at_time)->'released';
 UPDATE public.kq_living_beds SET topdress_code=material,topdress_since=at_time,
  topdress_until=public.kq_game_elapsed_deadline(at_time,duration*86400,public.rpc_kq_game_clock_cutover()),
  topdress_returned_n=coalesce(b.topdress_returned_n,0)+coalesce((release->>'n')::int,0),
  topdress_returned_p=coalesce(b.topdress_returned_p,0)+coalesce((release->>'p')::int,0),
  topdress_returned_k=coalesce(b.topdress_returned_k,0)+coalesce((release->>'k')::int,0),
  nitrogen_sealed=b.nitrogen_sealed+greatest(0,coalesce((release->>'n')::int,0)-coalesce(b.topdress_n_sealed,0)),
  topdress_n_sealed=0,revision=revision+1
 WHERE user_id=p_user_id AND zone_id=z;
 INSERT INTO public.kq_medium_receipts VALUES(p_user_id,p_request_key,p_command);
 RETURN public.kq_medium_before_topdress(p_user_id,NULL,NULL);
END $$;

REVOKE ALL ON FUNCTION public.kq_bed_topdress_layer(public.kq_living_beds,timestamptz),
 public.kq_living_bed_snapshot_before_topdress(uuid),public.kq_living_bed_snapshot(uuid),
 public.kq_medium_before_topdress(uuid,uuid,jsonb),public.rpc_kq_medium(uuid,uuid,jsonb)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
