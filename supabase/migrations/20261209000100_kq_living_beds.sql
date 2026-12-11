BEGIN;
CREATE TABLE public.kq_living_beds (
 user_id uuid NOT NULL REFERENCES public.kq_equipment_wallets(user_id) ON DELETE CASCADE,
 zone_id text NOT NULL,
 area int NOT NULL CHECK (area BETWEEN 1 AND 1000),
 revision int NOT NULL DEFAULT 1,
 reserve int NOT NULL DEFAULT 3 CHECK (reserve BETWEEN 0 AND 4),
 cycles int NOT NULL DEFAULT 0 CHECK (cycles>=0),
 covered boolean NOT NULL DEFAULT false,
 springtails boolean NOT NULL DEFAULT false,
 care_due boolean NOT NULL DEFAULT false,
 feed_ready_at timestamptz,
 active_run uuid,
 PRIMARY KEY (user_id,zone_id)
);
ALTER TABLE public.kq_living_beds ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_living_beds FROM PUBLIC,anon,authenticated,service_role;

-- All volumes and reserve values below are game parameters. No conversion
-- of the reserve index into real nutrient concentrations is intended.
CREATE FUNCTION public.kq_living_bed_installed(layout jsonb,zid text,p_area int) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT EXISTS(SELECT FROM jsonb_array_elements(coalesce(layout->'zones','[]'::jsonb)) z
 WHERE z->>'id'=zid AND z->'active'='true'::jsonb AND z->'optionCodes' ? 'SIM-SUBSTRATE-01'
 AND (z->>'width')::int*(z->>'height')::int=p_area);
$$;

CREATE FUNCTION public.kq_living_bed_snapshot(p_user uuid) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_build_object('mlPerM2',250000,'springtailPriceCents',450,
  'compostFree',coalesce((SELECT public.kq_supply_count(f.units) FROM public.kq_supply_free(p_user) f WHERE f.code='CARE-TERRALBA-LC1'),0),
  'beds',coalesce((SELECT jsonb_object_agg(b.zone_id,jsonb_build_object(
   'area',b.area,'volumeMl',b.area*250000,'revision',b.revision,'cycles',b.cycles,
   'covered',b.covered,'springtails',b.springtails,'careDue',b.care_due,
   'feedReadyAt',CASE WHEN b.feed_ready_at>statement_timestamp() THEN b.feed_ready_at END,
   'reserve',least(4,b.reserve+CASE WHEN b.feed_ready_at<=statement_timestamp() THEN 2 ELSE 0 END)))
   FROM public.kq_living_beds b WHERE b.user_id=p_user),'{}'::jsonb));
$$;

ALTER FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) RENAME TO kq_medium_before_living_beds;
REVOKE ALL ON FUNCTION public.kq_medium_before_living_beds(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.rpc_kq_medium(p_user_id uuid,p_request_key uuid DEFAULT NULL,p_command jsonb DEFAULT NULL)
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
 IF p_request_key IS NULL OR zid IS NULL OR length(zid)>80 OR act NOT IN ('bed-fill','bed-tidy','bed-feed','bed-fauna','bed-remove')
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
   IF b.feed_ready_at<=now_at THEN b.reserve:=least(4,b.reserve+2); b.feed_ready_at:=NULL; END IF;
   IF act='bed-remove' THEN
    DELETE FROM public.kq_living_beds WHERE user_id=p_user_id AND zone_id=zid;
   ELSIF act='bed-tidy' THEN
    IF NOT b.care_due THEN RAISE EXCEPTION 'kq_bed_plan_changed'; END IF;
    b.care_due:=false;
    -- The spent crop supplies surface residues only after a completed cycle.
    IF b.cycles>0 AND p_command->'cover'='true'::jsonb THEN b.covered:=true; END IF;
   ELSIF act='bed-feed' THEN
    IF b.care_due OR b.feed_ready_at IS NOT NULL OR b.reserve>2 THEN RAISE EXCEPTION 'kq_bed_feed_unused'; END IF;
    SELECT f.units INTO serials FROM public.kq_supply_free(p_user_id) f WHERE f.code='CARE-TERRALBA-LC1';
    IF public.kq_supply_count(serials)<a THEN RAISE EXCEPTION 'kq_bed_compost'; END IF;
    UPDATE public.kq_warehouse_input_stock SET remaining_units=remaining_units-public.kq_supply_first(serials,a)
     WHERE user_id=p_user_id AND code='CARE-TERRALBA-LC1';
    b.feed_ready_at:=public.kq_game_elapsed_deadline(now_at,
      CASE WHEN b.covered AND b.springtails THEN 43200 ELSE 86400 END,public.rpc_kq_game_clock_cutover());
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
    springtails=b.springtails,care_due=b.care_due,revision=b.revision+1 WHERE user_id=p_user_id AND zone_id=zid;
  END IF;
  INSERT INTO public.kq_medium_receipts VALUES(p_user_id,p_request_key,p_command);
 END IF;
 RETURN public.kq_medium_before_living_beds(p_user_id,NULL,NULL)||jsonb_build_object('livingSoil',public.kq_living_bed_snapshot(p_user_id));
END $$;

CREATE FUNCTION public.kq_living_bed_sow() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE b public.kq_living_beds%rowtype; at_time timestamptz:=clock_timestamp();
BEGIN
 IF NEW.status<>'active' OR NEW.warehouse_zone_id IS NULL THEN RETURN NEW; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||NEW.user_id::text,0));
 SELECT * INTO b FROM public.kq_living_beds WHERE user_id=NEW.user_id AND zone_id=NEW.warehouse_zone_id FOR UPDATE;
 IF NOT FOUND THEN RETURN NEW; END IF;
 IF b.care_due OR b.active_run IS NOT NULL OR NEW.state#>'{warehouse,activeAreaM2}' IS DISTINCT FROM to_jsonb(b.area)
   THEN RAISE EXCEPTION 'kq_bed_needs_care'; END IF;
 IF b.feed_ready_at<=at_time THEN b.reserve:=least(4,b.reserve+2); b.feed_ready_at:=NULL; END IF;
 IF b.reserve=0 THEN RAISE EXCEPTION 'kq_bed_exhausted'; END IF;
 IF b.covered THEN NEW.warehouse_medium_rate_percent:=85; END IF;
 UPDATE public.kq_living_beds SET active_run=NEW.id,revision=b.revision+1,
  reserve=b.reserve,feed_ready_at=b.feed_ready_at WHERE user_id=b.user_id AND zone_id=b.zone_id;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_01_living_bed_sow BEFORE INSERT ON public.kq_runs FOR EACH ROW EXECUTE FUNCTION public.kq_living_bed_sow();

CREATE FUNCTION public.kq_living_bed_finish() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE completed boolean:=false;
BEGIN
 IF TG_OP='UPDATE' THEN completed:=NEW.status='completed'; END IF;
 UPDATE public.kq_living_beds SET active_run=NULL,care_due=true,revision=revision+1,
  reserve=greatest(0,reserve-1),cycles=cycles+CASE WHEN completed THEN 1 ELSE 0 END
 WHERE user_id=OLD.user_id AND zone_id=OLD.warehouse_zone_id AND active_run=OLD.id;
 RETURN NULL;
END $$;
CREATE TRIGGER kq_living_bed_finish AFTER UPDATE OF status ON public.kq_runs
 FOR EACH ROW WHEN(OLD.status='active' AND NEW.status IS DISTINCT FROM OLD.status) EXECUTE FUNCTION public.kq_living_bed_finish();
CREATE TRIGGER kq_living_bed_deleted_run AFTER DELETE ON public.kq_runs FOR EACH ROW EXECUTE FUNCTION public.kq_living_bed_finish();

CREATE FUNCTION public.kq_living_bed_protect_plan() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF EXISTS(SELECT FROM public.kq_living_beds b WHERE b.user_id=NEW.user_id
  AND NOT public.kq_living_bed_installed(NEW.state,b.zone_id,b.area))
 THEN RAISE EXCEPTION 'kq_bed_protect_plan'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_living_bed_protect_plan BEFORE UPDATE OF state ON public.kq_warehouse_layouts
 FOR EACH ROW EXECUTE FUNCTION public.kq_living_bed_protect_plan();

REVOKE ALL ON FUNCTION public.kq_living_bed_installed(jsonb,text,int),public.kq_living_bed_snapshot(uuid),
 public.kq_living_bed_sow(),public.kq_living_bed_finish(),public.kq_living_bed_protect_plan(),public.rpc_kq_medium(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
