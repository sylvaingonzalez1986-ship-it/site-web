BEGIN;

-- Abstract game units, not a physical mass or a population estimate.
-- Old beds keep their soil, stock and compost deadline unchanged.
ALTER TABLE public.kq_living_beds
 ADD COLUMN worms boolean NOT NULL DEFAULT false,
 ADD COLUMN residue_units smallint NOT NULL DEFAULT 0 CHECK(residue_units BETWEEN 0 AND 4),
 ADD COLUMN residue_pending boolean NOT NULL DEFAULT false,
 ADD COLUMN feed_credit smallint NOT NULL DEFAULT 2 CHECK(feed_credit IN (1,2));

CREATE FUNCTION public.kq_living_bed_worm_habitat(covered boolean,mix jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT covered AND coalesce((mix#>>'{profile,air}')::int,50)>=35;
$$;

CREATE OR REPLACE FUNCTION public.kq_living_bed_snapshot(p_user uuid) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_build_object('mlPerM2',250000,'springtailPriceCents',450,'wormPriceCents',750,
  'compostFree',coalesce((SELECT public.kq_supply_count(f.units) FROM public.kq_supply_free(p_user) f WHERE f.code='CARE-TERRALBA-LC1'),0),
  'requiredZoneIds',coalesce((SELECT jsonb_agg(r.zone_id ORDER BY r.zone_id)
   FROM public.kq_living_bed_requirements r WHERE r.user_id=p_user),'[]'::jsonb),
  'beds',coalesce((SELECT jsonb_object_agg(b.zone_id,jsonb_build_object(
   'area',b.area,'volumeMl',b.area*250000,'revision',b.revision,'cycles',b.cycles,
   'mix',b.mix,'covered',b.covered,'springtails',b.springtails,'careDue',b.care_due,'worms',b.worms,'residueUnits',b.residue_units,
   'wormHabitatReady',public.kq_living_bed_worm_habitat(b.covered,b.mix),
   'feedSource',CASE WHEN b.feed_ready_at>statement_timestamp() THEN CASE b.feed_credit WHEN 1 THEN 'residues' ELSE 'compost' END END,
   'feedCredit',CASE WHEN b.feed_ready_at>statement_timestamp() THEN b.feed_credit END,
   'feedReadyAt',CASE WHEN b.feed_ready_at>statement_timestamp() THEN b.feed_ready_at END,
   'reserve',least(4,b.reserve+CASE WHEN b.feed_ready_at<=statement_timestamp() THEN b.feed_credit ELSE 0 END)))
   FROM public.kq_living_beds b WHERE b.user_id=p_user),'{}'::jsonb));
$$;

CREATE OR REPLACE FUNCTION public.kq_living_bed_sow() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE b public.kq_living_beds%rowtype; at_time timestamptz:=clock_timestamp();
BEGIN
 IF NEW.status<>'active' OR NEW.warehouse_zone_id IS NULL THEN RETURN NEW; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||NEW.user_id::text,0));
 SELECT * INTO b FROM public.kq_living_beds WHERE user_id=NEW.user_id AND zone_id=NEW.warehouse_zone_id FOR UPDATE;
 IF NOT FOUND THEN
  IF EXISTS(SELECT FROM public.kq_living_bed_requirements WHERE user_id=NEW.user_id AND zone_id=NEW.warehouse_zone_id)
   THEN RAISE EXCEPTION 'kq_bed_unfilled'; END IF;
  RETURN NEW;
 END IF;
 IF b.care_due OR b.active_run IS NOT NULL OR NEW.state#>'{warehouse,activeAreaM2}' IS DISTINCT FROM to_jsonb(b.area)
   THEN RAISE EXCEPTION 'kq_bed_needs_care'; END IF;
 IF b.feed_ready_at<=at_time THEN b.reserve:=least(4,b.reserve+b.feed_credit); b.feed_ready_at:=NULL; b.feed_credit:=2; END IF;
 IF b.reserve=0 THEN RAISE EXCEPTION 'kq_bed_exhausted'; END IF;
 IF b.mix IS NOT NULL THEN
  NEW.state:=NEW.state||jsonb_build_object('livingBedRootStress',jsonb_build_object('zoneId',b.zone_id,'lossPercent',(b.mix#>>'{profile,rootStress}')::int));
  NEW.warehouse_medium_rate_percent:=greatest(70,(b.mix#>>'{profile,dryRate}')::int-CASE WHEN b.covered THEN 15 ELSE 0 END);
 ELSIF b.covered THEN NEW.warehouse_medium_rate_percent:=85; END IF;
 UPDATE public.kq_living_beds SET active_run=NEW.id,revision=b.revision+1,
  reserve=b.reserve,feed_ready_at=b.feed_ready_at,feed_credit=b.feed_credit WHERE user_id=b.user_id AND zone_id=b.zone_id;
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.kq_living_bed_finish() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE completed boolean:=false;
BEGIN
 IF TG_OP='UPDATE' THEN completed:=NEW.status='completed'; END IF;
 UPDATE public.kq_living_beds SET active_run=NULL,care_due=true,residue_pending=completed,revision=revision+1,
  reserve=greatest(0,reserve-1),cycles=cycles+CASE WHEN completed THEN 1 ELSE 0 END
 WHERE user_id=OLD.user_id AND zone_id=OLD.warehouse_zone_id AND active_run=OLD.id;
 RETURN NULL;
END $$;
-- Preserve the existing authoritative receipt, work-access, pricing and stock flow.
CREATE OR REPLACE FUNCTION public.kq_medium_before_bed_blends(p_user_id uuid,p_request_key uuid DEFAULT NULL,p_command jsonb DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE act text:=p_command->>'action'; zid text:=p_command->>'zoneId'; old_cmd jsonb; base jsonb;
 b public.kq_living_beds%rowtype; a int; now_at timestamptz:=clock_timestamp(); stock bigint; needed bigint;
 offer jsonb; packs bigint; payment bigint; cash bigint; serials int8multirange;
BEGIN
 IF p_user_id IS NULL THEN RAISE EXCEPTION 'kq_medium_invalid'; END IF;
 IF p_command IS NULL OR coalesce(act,'') NOT LIKE 'bed-%' THEN
  IF act IN ('reserve','reserve-pots','repot') THEN
   PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
   IF EXISTS(SELECT FROM public.kq_living_beds WHERE user_id=p_user_id AND zone_id=zid)
     THEN RAISE EXCEPTION 'kq_bed_already'; END IF;
  END IF;
  base:=public.kq_medium_before_living_beds(p_user_id,p_request_key,p_command);
  RETURN base||jsonb_build_object('livingSoil',public.kq_living_bed_snapshot(p_user_id));
 END IF;
 IF p_request_key IS NULL OR zid IS NULL OR length(zid)>80 OR act NOT IN ('bed-fill','bed-tidy','bed-feed','bed-fauna','bed-remove','bed-worms','bed-recycle')
  THEN RAISE EXCEPTION 'kq_medium_invalid'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 SELECT command INTO old_cmd FROM public.kq_medium_receipts WHERE user_id=p_user_id AND request_key=p_request_key;
 IF FOUND THEN
  IF old_cmd IS DISTINCT FROM p_command THEN RAISE EXCEPTION 'kq_medium_replay'; END IF;
 ELSE
  SELECT cash_cents INTO cash FROM public.kq_equipment_wallets WHERE user_id=p_user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'kq_medium_profile'; END IF;
  SELECT z.area INTO a FROM public.kq_medium_zones(p_user_id) z WHERE id=zid AND NOT z.running;
  IF NOT FOUND THEN RAISE EXCEPTION 'kq_bed_unavailable'; END IF;
  IF NOT EXISTS(SELECT FROM public.kq_warehouse_layouts w WHERE w.user_id=p_user_id AND public.kq_living_bed_installed(w.state,zid,a))
   THEN RAISE EXCEPTION 'kq_bed_unavailable'; END IF;
  SELECT * INTO b FROM public.kq_living_beds WHERE user_id=p_user_id AND zone_id=zid FOR UPDATE;
  IF act='bed-fill' THEN
   IF b.zone_id IS NOT NULL THEN RAISE EXCEPTION 'kq_bed_already'; END IF;
   IF p_command->'expectedArea' IS DISTINCT FROM to_jsonb(a) OR
      EXISTS(SELECT FROM public.kq_pot_next_zones WHERE user_id=p_user_id AND zone_id=zid) OR
      EXISTS(SELECT FROM public.kq_medium_next_zones WHERE user_id=p_user_id AND zone_id=zid)
    THEN RAISE EXCEPTION 'kq_bed_plan_changed'; END IF;
   needed:=a*250000;
   offer:=public.kq_medium_rules()->'ingredients'->'TERREAUH10';
   SELECT ml INTO stock FROM public.kq_medium_ingredient_stock WHERE user_id=p_user_id AND code='TERREAUH10';
   stock:=coalesce(stock,0);
   packs:=ceil(greatest(0,needed-stock)::numeric/(offer->>'packMl')::bigint);
   payment:=packs*(offer->>'priceCents')::bigint;
   IF p_command->'expectedCents' IS DISTINCT FROM to_jsonb(payment) THEN RAISE EXCEPTION 'kq_medium_price'; END IF;
   IF cash<payment THEN RAISE EXCEPTION 'kq_medium_cash'; END IF;
   IF payment>0 THEN
    PERFORM public.kq_treasury_initialize(p_user_id);
    UPDATE public.kq_equipment_wallets SET cash_cents=cash_cents-payment,updated_at=now_at WHERE user_id=p_user_id;
    PERFORM public.kq_treasury_pair(p_user_id,'culture-input','warehouse-bed:'||p_request_key::text,
     now_at,'expense_other','suspense',payment,'Terreau pour bac de sol vivant');
   END IF;
   INSERT INTO public.kq_medium_ingredient_stock VALUES(p_user_id,'TERREAUH10',stock+packs*(offer->>'packMl')::bigint-needed)
   ON CONFLICT(user_id,code) DO UPDATE SET ml=excluded.ml;
   INSERT INTO public.kq_living_beds(user_id,zone_id,area) VALUES(p_user_id,zid,a);
  ELSE
   IF b.zone_id IS NULL OR b.active_run IS NOT NULL OR p_command->'expectedRevision' IS DISTINCT FROM to_jsonb(b.revision)
    THEN RAISE EXCEPTION 'kq_bed_plan_changed'; END IF;
   IF b.feed_ready_at<=now_at THEN b.reserve:=least(4,b.reserve+b.feed_credit); b.feed_ready_at:=NULL; b.feed_credit:=2; END IF;
   IF act='bed-remove' THEN
    DELETE FROM public.kq_living_beds WHERE user_id=p_user_id AND zone_id=zid;
   ELSIF act='bed-tidy' THEN
    IF NOT b.care_due THEN RAISE EXCEPTION 'kq_bed_plan_changed'; END IF;
    b.care_due:=false;
    -- The spent crop supplies surface residues only after a completed cycle.
    IF b.cycles>0 AND p_command->'cover'='true'::jsonb THEN
     b.covered:=true;
     IF b.residue_pending THEN b.residue_units:=least(4,b.residue_units+2); END IF;
    END IF;
    b.residue_pending:=false;
   ELSIF act='bed-feed' THEN
    IF b.care_due OR b.feed_ready_at IS NOT NULL OR b.reserve>2 THEN RAISE EXCEPTION 'kq_bed_feed_unused'; END IF;
    SELECT f.units INTO serials FROM public.kq_supply_free(p_user_id) f WHERE f.code='CARE-TERRALBA-LC1';
    IF public.kq_supply_count(serials)<a THEN RAISE EXCEPTION 'kq_bed_compost'; END IF;
    UPDATE public.kq_warehouse_input_stock SET remaining_units=remaining_units-public.kq_supply_first(serials,a)
     WHERE user_id=p_user_id AND code='CARE-TERRALBA-LC1';
    b.feed_ready_at:=public.kq_game_elapsed_deadline(now_at,
      CASE WHEN b.covered AND b.springtails THEN 43200 ELSE 86400 END,public.rpc_kq_game_clock_cutover());
   ELSIF act='bed-recycle' THEN
    IF b.care_due OR NOT b.worms OR NOT public.kq_living_bed_worm_habitat(b.covered,b.mix)
      OR b.residue_units<2 OR b.feed_ready_at IS NOT NULL OR b.reserve>2
     THEN RAISE EXCEPTION 'kq_bed_recycle_unavailable'; END IF;
    b.residue_units:=b.residue_units-2;
    b.feed_credit:=1;
    b.feed_ready_at:=public.kq_game_elapsed_deadline(now_at,86400,public.rpc_kq_game_clock_cutover());
   ELSIF act='bed-worms' THEN
    IF b.care_due OR b.worms OR NOT public.kq_living_bed_worm_habitat(b.covered,b.mix) OR b.residue_units<2
     THEN RAISE EXCEPTION 'kq_bed_worm_habitat'; END IF;
    IF p_command->'expectedCents' IS DISTINCT FROM '750'::jsonb THEN RAISE EXCEPTION 'kq_medium_price'; END IF;
    IF cash<750 THEN RAISE EXCEPTION 'kq_medium_cash'; END IF;
    PERFORM public.kq_treasury_initialize(p_user_id);
    UPDATE public.kq_equipment_wallets SET cash_cents=cash_cents-750,updated_at=now_at WHERE user_id=p_user_id;
    PERFORM public.kq_treasury_pair(p_user_id,'culture-input','warehouse-bed:'||p_request_key::text,
     now_at,'expense_other','suspense',750,'Vers de compost : prix de jeu');
    b.worms:=true;
   ELSE
    IF NOT b.covered OR b.springtails OR p_command->'expectedCents' IS DISTINCT FROM '450'::jsonb
     THEN RAISE EXCEPTION 'kq_bed_plan_changed'; END IF;
    IF cash<450 THEN RAISE EXCEPTION 'kq_medium_cash'; END IF;
    PERFORM public.kq_treasury_initialize(p_user_id);
    UPDATE public.kq_equipment_wallets SET cash_cents=cash_cents-450,updated_at=now_at WHERE user_id=p_user_id;
    PERFORM public.kq_treasury_pair(p_user_id,'culture-input','warehouse-bed:'||p_request_key::text,
     now_at,'expense_other','suspense',450,'Collemboles : prix de jeu');
    b.springtails:=true;
   END IF;
   UPDATE public.kq_living_beds SET reserve=b.reserve,feed_ready_at=b.feed_ready_at,covered=b.covered,
    springtails=b.springtails,worms=b.worms,residue_units=b.residue_units,residue_pending=b.residue_pending,
    feed_credit=b.feed_credit,care_due=b.care_due,revision=b.revision+1 WHERE user_id=p_user_id AND zone_id=zid;
  END IF;
  INSERT INTO public.kq_medium_receipts VALUES(p_user_id,p_request_key,p_command);
 END IF;
 RETURN public.kq_medium_before_living_beds(p_user_id,NULL,NULL)||jsonb_build_object('livingSoil',public.kq_living_bed_snapshot(p_user_id));
END $$;

REVOKE ALL ON FUNCTION public.kq_living_bed_worm_habitat(boolean,jsonb), public.kq_medium_before_bed_blends(uuid,uuid,jsonb)
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
