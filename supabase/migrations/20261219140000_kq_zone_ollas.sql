BEGIN;
SET LOCAL lock_timeout='5s';

CREATE TABLE public.kq_zone_ollas(
 user_id uuid NOT NULL, zone_id text NOT NULL, litres int NOT NULL CHECK(litres IN(3,6,9,12)),
 units int NOT NULL CHECK(units>0), x int NOT NULL CHECK(x BETWEEN 60 AND 940),
 remaining numeric NOT NULL CHECK(remaining BETWEEN 0 AND litres*units*1000),
 supplied numeric NOT NULL DEFAULT 0 CHECK(supplied>=remaining),
 PRIMARY KEY(user_id,zone_id),
 FOREIGN KEY(user_id,zone_id) REFERENCES public.kq_living_beds(user_id,zone_id) ON DELETE CASCADE
);
ALTER TABLE public.kq_zone_ollas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.kq_zone_ollas FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.kq_zone_olla_offers(area int)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT jsonb_agg(jsonb_build_object('litres',l,'units',ceil(area/m2),'coverage',m2,
 'priceCents',price*ceil(area/m2)) ORDER BY l)
 FROM (VALUES(3,0.5,1600),(6,1,2600),(9,2,4300),(12,3,5900)) v(l,m2,price)
$$;

-- Evaluate the same drying curve before its minimum clamp. The reservoir
-- covers part of NEW losses below 72, never a pre-existing deficit.
CREATE FUNCTION public.kq_zone_olla_flow(r public.kq_runs,p_level numeric,p_anchor timestamptz,p_stage int,p_at timestamptz)
RETURNS TABLE(water numeric,used_ml numeric) LANGUAGE sql STABLE SET search_path='' AS $$
 WITH loss AS (
 SELECT b.area,o.remaining,o.x,coalesce(p_level,(public.kq_warehouse_care_rules()->>'initial')::numeric) AS level,
  1000000-public.kq_medium_water_percent(1000000,p_anchor,p_stage,p_at,r.state,r.warehouse_zone_id,
  round(r.warehouse_medium_rate_percent*r.warehouse_pot_rate_percent/100.0)::int)
  +public.kq_bed_root_water_demand(r.user_id,r.warehouse_zone_id,p_anchor,p_at) AS demand
 FROM public.kq_zone_ollas o JOIN public.kq_living_beds b USING(user_id,zone_id)
 WHERE o.user_id=r.user_id AND o.zone_id=r.warehouse_zone_id AND r.campaign_id IS NULL
 AND r.status='active' AND b.active_run=r.id
 ), flow AS (
 SELECT *,least(remaining*.028/area,greatest(0,demand-greatest(0,level-72))*
  CASE WHEN x BETWEEN 200 AND 800 THEN .68 ELSE .48 END) gain FROM loss
 )
 SELECT greatest((public.kq_warehouse_care_rules()->>'minimum')::numeric,level-demand+gain),
 least(remaining,gain*area/.028) FROM flow
$$;

ALTER FUNCTION public.kq_bed_water_with_companions(public.kq_runs,numeric,timestamptz,int,timestamptz) RENAME TO kq_bed_water_before_zone_ollas;
CREATE FUNCTION public.kq_bed_water_with_companions(r public.kq_runs,p_level numeric,p_anchor timestamptz,p_stage int,p_at timestamptz)
RETURNS numeric LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT coalesce((SELECT water FROM public.kq_zone_olla_flow(r,p_level,p_anchor,p_stage,p_at)),
 public.kq_bed_water_before_zone_ollas(r,p_level,p_anchor,p_stage,p_at))
$$;

-- Only an actual change of water anchor consumes the settled interval.
CREATE FUNCTION public.kq_zone_olla_settle() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE stop_at timestamptz; used numeric;
BEGIN
 IF OLD.status='active' AND OLD.campaign_id IS NULL AND OLD.warehouse_zone_id IS NOT NULL THEN
  stop_at:=CASE WHEN NEW.status<>'active' THEN clock_timestamp() ELSE NEW.warehouse_water_at END;
  IF stop_at>coalesce(OLD.warehouse_water_at,OLD.started_at) THEN
   SELECT used_ml INTO used FROM public.kq_zone_olla_flow(OLD,OLD.warehouse_water_percent,
    coalesce(OLD.warehouse_water_at,OLD.started_at),coalesce((OLD.state->>'stageIndex')::int,0),stop_at);
   IF used>0 THEN UPDATE public.kq_zone_ollas SET remaining=greatest(0,remaining-used)
    WHERE user_id=OLD.user_id AND zone_id=OLD.warehouse_zone_id; END IF;
  END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER zz_kq_zone_olla_settle BEFORE UPDATE ON public.kq_runs
 FOR EACH ROW WHEN (OLD.warehouse_water_at IS DISTINCT FROM NEW.warehouse_water_at OR OLD.status IS DISTINCT FROM NEW.status)
 EXECUTE FUNCTION public.kq_zone_olla_settle();

CREATE FUNCTION public.kq_zone_olla_read(p_user uuid,p_at timestamptz) RETURNS jsonb LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT coalesce(jsonb_object_agg(b.zone_id,jsonb_build_object('offers',public.kq_zone_olla_offers(b.area),
 'installed',CASE WHEN o.units IS NOT NULL THEN jsonb_build_object('litres',o.litres,'units',o.units,'x',o.x,
 'remainingMl',floor(greatest(0,o.remaining-coalesce(f.used_ml,0)))) END)),'{}'::jsonb)
 FROM public.kq_living_beds b LEFT JOIN public.kq_zone_ollas o USING(user_id,zone_id)
 LEFT JOIN public.kq_runs r ON r.id=b.active_run AND r.user_id=b.user_id
 LEFT JOIN LATERAL public.kq_zone_olla_flow(r,r.warehouse_water_percent,coalesce(r.warehouse_water_at,r.started_at),
 coalesce((r.state->>'stageIndex')::int,0),p_at) f ON true WHERE b.user_id=p_user
$$;

ALTER FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) RENAME TO kq_medium_before_zone_ollas;
CREATE FUNCTION public.rpc_kq_medium(p_user_id uuid,p_request_key uuid,p_command jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE act text:=p_command->>'action'; z text:=p_command->>'zoneId'; prior jsonb; base jsonb;
 b public.kq_living_beds; r public.kq_runs; o public.kq_zone_ollas; plan jsonb;
 quote jsonb; cost int; balance int; at_time timestamptz; level numeric; pos int;
BEGIN
 IF act IN ('bed-olla-install','bed-olla-refill','fill-olla') THEN
  IF p_user_id IS NULL OR p_request_key IS NULL OR z IS NULL THEN RAISE EXCEPTION 'kq_medium_invalid'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
  SELECT command INTO prior FROM public.kq_medium_receipts WHERE user_id=p_user_id AND request_key=p_request_key;
  IF FOUND AND prior IS DISTINCT FROM p_command THEN RAISE EXCEPTION 'kq_medium_replay'; END IF;
  IF prior IS NULL AND act='fill-olla' AND EXISTS(SELECT FROM public.kq_zone_ollas WHERE user_id=p_user_id AND zone_id=z)
    THEN RAISE EXCEPTION 'kq_olla_owned'; END IF;
  IF prior IS NULL AND act<>'fill-olla' THEN
   SELECT cash_cents INTO balance FROM public.kq_equipment_wallets WHERE user_id=p_user_id FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION 'kq_medium_profile'; END IF;
   SELECT state INTO plan FROM public.kq_warehouse_layouts WHERE user_id=p_user_id;
   SELECT * INTO r FROM public.kq_runs WHERE user_id=p_user_id AND id=(SELECT active_run FROM public.kq_living_beds WHERE user_id=p_user_id AND zone_id=z) FOR UPDATE;
   SELECT * INTO b FROM public.kq_living_beds WHERE user_id=p_user_id AND zone_id=z FOR UPDATE;
   IF NOT FOUND OR plan IS NULL OR NOT public.kq_living_bed_installed(plan,z,b.area)
    OR NOT public.kq_warehouse_zone_work_access(plan,z) OR (b.active_run IS NOT NULL AND
    (r.id IS DISTINCT FROM b.active_run OR r.status<>'active' OR r.campaign_id IS NOT NULL))
    THEN RAISE EXCEPTION 'kq_olla_zone'; END IF;
   IF p_command->'expectedRevision' IS DISTINCT FROM to_jsonb(b.revision) THEN RAISE EXCEPTION 'kq_medium_price'; END IF;
   at_time:=clock_timestamp();
   IF r.warehouse_olla_end>at_time OR r.warehouse_water_at>at_time THEN RAISE EXCEPTION 'kq_olla_water'; END IF;
   SELECT * INTO o FROM public.kq_zone_ollas WHERE user_id=p_user_id AND zone_id=z FOR UPDATE;
   IF r.id IS NOT NULL THEN
    level:=public.kq_bed_habitat_water(r,at_time);
    UPDATE public.kq_runs SET warehouse_water_percent=level,warehouse_water_at=at_time WHERE id=r.id;
   END IF;
   IF act='bed-olla-install' THEN
    IF o.units IS NOT NULL THEN RAISE EXCEPTION 'kq_olla_owned'; END IF;
    SELECT v INTO quote FROM jsonb_array_elements(public.kq_zone_olla_offers(b.area)) v WHERE v->'litres'=p_command->'litres';
    cost:=(quote->>'priceCents')::int;
    pos:=(p_command->>'x')::int;
    IF pos IS NULL OR pos NOT BETWEEN 60 AND 940 OR cost IS NULL OR p_command->'expectedCents' IS DISTINCT FROM to_jsonb(cost)
     THEN RAISE EXCEPTION 'kq_medium_price'; END IF;
    IF balance<cost THEN RAISE EXCEPTION 'kq_medium_cash'; END IF;
    PERFORM public.kq_treasury_initialize(p_user_id);
    UPDATE public.kq_equipment_wallets SET cash_cents=cash_cents-cost,updated_at=at_time WHERE user_id=p_user_id;
    INSERT INTO public.kq_zone_ollas(user_id,zone_id,litres,units,x,remaining)
     VALUES(p_user_id,z,(quote->>'litres')::int,(quote->>'units')::int,pos,0);
    PERFORM public.kq_treasury_pair(p_user_id,'culture-input','zone-olla:'||p_request_key::text,at_time,'expense_other','suspense',cost,'Ollas · '||z);
   ELSE
    UPDATE public.kq_zone_ollas SET supplied=supplied+(litres*units*1000-remaining),remaining=litres*units*1000
     WHERE user_id=p_user_id AND zone_id=z AND remaining<litres*units*1000;
    IF NOT FOUND THEN RAISE EXCEPTION 'kq_olla_water'; END IF;
    PERFORM public.kq_player_work_charge(p_user_id,.5);
   END IF;
   UPDATE public.kq_living_beds SET revision=revision+1 WHERE user_id=p_user_id AND zone_id=z;
   INSERT INTO public.kq_medium_receipts VALUES(p_user_id,p_request_key,p_command);
  END IF;
 END IF;
 IF act IN ('bed-olla-install','bed-olla-refill') THEN
  base:=public.kq_medium_before_zone_ollas(p_user_id,NULL,NULL);
 ELSE
  base:=public.kq_medium_before_zone_ollas(p_user_id,p_request_key,p_command);
 END IF;
 RETURN base||jsonb_build_object('zoneOllas',public.kq_zone_olla_read(p_user_id,clock_timestamp()));
END $$;
REVOKE ALL ON FUNCTION public.kq_zone_olla_offers(int), public.kq_zone_olla_flow(public.kq_runs,numeric,timestamptz,int,timestamptz),
 public.kq_bed_water_with_companions(public.kq_runs,numeric,timestamptz,int,timestamptz),
 public.kq_zone_olla_settle(),public.kq_zone_olla_read(uuid,timestamptz),public.kq_medium_before_zone_ollas(uuid,uuid,jsonb),
 public.rpc_kq_medium(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) TO service_role;
COMMIT;
