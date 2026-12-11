BEGIN;
CREATE TABLE public.kq_olla_equipment (
 user_id uuid NOT NULL REFERENCES public.kq_equipment_wallets(user_id) ON DELETE CASCADE,
 model text NOT NULL,
 busy_until timestamptz,
 PRIMARY KEY(user_id,model)
);
ALTER TABLE public.kq_olla_equipment ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_olla_equipment FROM PUBLIC,anon,authenticated,service_role;

ALTER TABLE public.kq_runs ADD COLUMN warehouse_olla_start timestamptz,
 ADD COLUMN warehouse_olla_end timestamptz,
 ADD COLUMN warehouse_olla_ml integer,
 ADD COLUMN warehouse_olla_area integer,
 ADD CONSTRAINT kq_olla_fill_consistent CHECK(
  (warehouse_olla_start IS NULL AND warehouse_olla_end IS NULL AND warehouse_olla_ml IS NULL AND warehouse_olla_area IS NULL)
  OR (warehouse_olla_start IS NOT NULL AND warehouse_olla_end>warehouse_olla_start
     AND warehouse_olla_ml BETWEEN 1 AND 4000 AND warehouse_olla_area BETWEEN 1 AND 4
     AND warehouse_olla_end IS NOT NULL AND warehouse_olla_ml IS NOT NULL AND warehouse_olla_area IS NOT NULL));

CREATE FUNCTION public.kq_olla_catalog() RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT jsonb_build_object(
 'terr-bottle-1',jsonb_build_object('name','Olla bouteille Terralba','sourceId',1216,'sourceVariant',4322,'priceCents',1890,'capacityMl',1000,'zoneMaxM2',1,'gameSeconds',172800),
 'lutton-4',jsonb_build_object('name','Olla Lutton','sourceId',30,'sourceVariant',175,'priceCents',3600,'capacityMl',4000,'zoneMaxM2',4,'gameSeconds',518400));
$$;

CREATE FUNCTION public.kq_olla_fraction(at_time timestamptz,fill_start timestamptz,fill_end timestamptz)
RETURNS numeric LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 SELECT greatest(0,least(1,extract(epoch FROM at_time-fill_start)/nullif(extract(epoch FROM fill_end-fill_start),0)));
$$;

CREATE FUNCTION public.kq_olla_water(level numeric,anchor_at timestamptz,stage int,at_time timestamptz,
 run_state jsonb,zone_id text,medium_rate_percent int,fill_start timestamptz,fill_end timestamptz,ml int,area int)
RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 WITH projected AS (
   SELECT least(at_time,fill_end) AS progress_at,
   greatest(0,coalesce(public.kq_olla_fraction(least(at_time,fill_end),fill_start,fill_end)
     -public.kq_olla_fraction(anchor_at,fill_start,fill_end),0))
     *coalesce((ml::numeric/nullif(area,0))*0.028,0) AS gain
 ), mixed AS (
   SELECT p.*,public.kq_medium_water_percent(level,anchor_at,stage,p.progress_at,run_state,zone_id,medium_rate_percent) AS dry FROM projected p
 )
 SELECT CASE WHEN fill_start IS NULL OR at_time<=fill_start OR anchor_at>=fill_end
  THEN public.kq_medium_water_percent(level,anchor_at,stage,at_time,run_state,zone_id,medium_rate_percent)
  WHEN at_time<=fill_end THEN greatest(dry,least(65,dry+gain))
  ELSE public.kq_medium_water_percent(greatest(dry,least(65,dry+gain)),fill_end,stage,at_time,run_state,zone_id,medium_rate_percent)
 END FROM mixed;
$$;

DO $hooks$
DECLARE body text; fragment text; instant text;
BEGIN
 body:=pg_get_functiondef('public.kq_warehouse_care_needs(uuid,timestamptz)'::regprocedure);
 fragment:='r.warehouse_zone_id,r.warehouse_medium_rate_percent)';
 IF strpos(body,fragment)=0 THEN RAISE EXCEPTION 'kq_olla_needs_anchor'; END IF;
 EXECUTE replace(replace(body,'public.kq_medium_water_percent(','public.kq_olla_water('),fragment,
 'r.warehouse_zone_id,r.warehouse_medium_rate_percent,r.warehouse_olla_start,r.warehouse_olla_end,r.warehouse_olla_ml,r.warehouse_olla_area)');
 body:=pg_get_functiondef('public.kq_warehouse_water_before_stage()'::regprocedure);
 FOREACH instant IN ARRAY ARRAY['work_time','at'] LOOP
  fragment:='public.kq_medium_water_percent(level,level_at,old_stage,'||instant||',OLD.state,OLD.warehouse_zone_id,OLD.warehouse_medium_rate_percent)';
  IF strpos(body,fragment)=0 THEN RAISE EXCEPTION 'kq_olla_stage_anchor'; END IF;
  body:=replace(body,fragment,replace(left(fragment,-1),'kq_medium_water_percent','kq_olla_water')
    ||',OLD.warehouse_olla_start,OLD.warehouse_olla_end,OLD.warehouse_olla_ml,OLD.warehouse_olla_area)');
 END LOOP;
 EXECUTE body;
END $hooks$;

CREATE FUNCTION public.kq_olla_snapshot(p_user uuid,p_at timestamptz)
RETURNS jsonb LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_build_object('models',public.kq_olla_catalog(),
 'owned',coalesce((SELECT jsonb_object_agg(o.model,jsonb_build_object('busyUntil',o.busy_until)) FROM public.kq_olla_equipment o WHERE user_id=p_user),'{}'::jsonb),
 'zones',coalesce((SELECT jsonb_agg(jsonb_build_object('id',n.zone_id,'area',n.area,'water',n.water,'target',n.target,
 'waterMl',coalesce(round(r.warehouse_olla_ml*(1-public.kq_olla_fraction(p_at,r.warehouse_olla_start,r.warehouse_olla_end))),0))
 ORDER BY n.zone_id)
 FROM public.kq_warehouse_care_needs(p_user,p_at) n JOIN public.kq_runs r ON r.id=n.run_id
 JOIN public.kq_warehouse_layouts w ON w.user_id=r.user_id WHERE public.kq_warehouse_zone_work_access(w.state,n.zone_id)),'[]'::jsonb),
 'serverNow',p_at);
$$;

ALTER FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) RENAME TO kq_medium_before_olla;
CREATE FUNCTION public.rpc_kq_medium(p_user_id uuid,p_request_key uuid DEFAULT NULL,p_command jsonb DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 act text:=p_command->>'action'; key text:=p_command->>'model'; at_time timestamptz:=clock_timestamp();
 info jsonb:=public.kq_olla_catalog()->key; plan jsonb;
 bought public.kq_olla_equipment%rowtype; prior jsonb; run_row public.kq_runs%rowtype;
 n record; cost int; balance bigint; until_time timestamptz; base jsonb;
BEGIN
 IF act IS DISTINCT FROM 'buy-olla' AND act IS DISTINCT FROM 'fill-olla' THEN
  base:=public.kq_medium_before_olla(p_user_id,p_request_key,p_command);
  IF base IS NULL THEN RETURN NULL; END IF;
  RETURN base||jsonb_build_object('olla',public.kq_olla_snapshot(p_user_id,clock_timestamp()));
 END IF;
 IF p_user_id IS NULL OR p_request_key IS NULL OR info IS NULL THEN RAISE EXCEPTION 'kq_medium_invalid'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 at_time:=clock_timestamp();
 SELECT command INTO prior FROM public.kq_medium_receipts WHERE user_id=p_user_id AND request_key=p_request_key;
 IF FOUND THEN
  IF prior IS DISTINCT FROM p_command THEN RAISE EXCEPTION 'kq_medium_replay'; END IF;
  RETURN public.kq_medium_snapshot(p_user_id)||jsonb_build_object('olla',public.kq_olla_snapshot(p_user_id,at_time));
 END IF;
 SELECT cash_cents INTO balance FROM public.kq_equipment_wallets WHERE user_id=p_user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'kq_medium_profile'; END IF;
 SELECT * INTO bought FROM public.kq_olla_equipment WHERE user_id=p_user_id AND model=key FOR UPDATE;
 IF act='buy-olla' THEN
  IF bought.user_id IS NOT NULL THEN RAISE EXCEPTION 'kq_olla_owned'; END IF;
  cost:=(info->>'priceCents')::int;
  IF p_command->'expectedCents' IS DISTINCT FROM to_jsonb(cost) THEN RAISE EXCEPTION 'kq_medium_price'; END IF;
  IF balance<cost THEN RAISE EXCEPTION 'kq_medium_cash'; END IF;
  PERFORM public.kq_treasury_initialize(p_user_id);
  UPDATE public.kq_equipment_wallets SET cash_cents=cash_cents-cost,updated_at=at_time WHERE user_id=p_user_id;
  INSERT INTO public.kq_olla_equipment(user_id,model) VALUES(p_user_id,key);
  PERFORM public.kq_treasury_pair(p_user_id,'culture-input','warehouse-olla:'||p_request_key::text,
    at_time,'expense_other','suspense',cost,info->>'name');
 ELSE
  IF bought.user_id IS NULL OR bought.busy_until>at_time THEN RAISE EXCEPTION 'kq_olla_busy'; END IF;
  SELECT state INTO plan FROM public.kq_warehouse_layouts WHERE user_id=p_user_id;
  SELECT * INTO n FROM public.kq_warehouse_care_needs(p_user_id,at_time) c WHERE c.zone_id=p_command->>'zoneId';
  IF NOT FOUND OR plan IS NULL OR NOT public.kq_warehouse_zone_work_access(plan,n.zone_id)
   OR n.area<1 OR n.area>(info->>'zoneMaxM2')::int THEN RAISE EXCEPTION 'kq_olla_zone'; END IF;
  SELECT * INTO run_row FROM public.kq_runs WHERE id=n.run_id AND user_id=p_user_id AND status='active' FOR UPDATE;
  IF NOT FOUND OR run_row.warehouse_olla_end>at_time OR n.water>=least(n.target,65)
   OR run_row.warehouse_water_at>at_time THEN RAISE EXCEPTION 'kq_olla_water'; END IF;
  until_time:=public.kq_game_elapsed_deadline(at_time,(info->>'gameSeconds')::numeric,public.rpc_kq_game_clock_cutover());
  PERFORM public.kq_player_work_charge(p_user_id,.5);
  UPDATE public.kq_runs SET warehouse_water_percent=n.water,warehouse_water_at=at_time,
   warehouse_olla_start=at_time,warehouse_olla_end=until_time,
   warehouse_olla_ml=least((info->>'capacityMl')::int,n.area*1000),warehouse_olla_area=n.area WHERE id=n.run_id;
  UPDATE public.kq_olla_equipment SET busy_until=until_time WHERE user_id=p_user_id AND model=key;
 END IF;
 INSERT INTO public.kq_medium_receipts VALUES(p_user_id,p_request_key,p_command);
 RETURN public.kq_medium_snapshot(p_user_id)||jsonb_build_object('olla',public.kq_olla_snapshot(p_user_id,at_time));
END $$;
REVOKE ALL ON FUNCTION public.kq_olla_catalog(),public.kq_olla_fraction(timestamptz,timestamptz,timestamptz),
 public.kq_olla_water(numeric,timestamptz,int,timestamptz,jsonb,text,int,timestamptz,timestamptz,int,int),
 public.kq_olla_snapshot(uuid,timestamptz),public.kq_medium_before_olla(uuid,uuid,jsonb),
 public.rpc_kq_medium(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) TO service_role;
COMMIT;
