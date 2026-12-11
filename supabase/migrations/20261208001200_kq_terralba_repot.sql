BEGIN;
DO $catalog$
DECLARE def text; anchor text;
BEGIN
 def:=pg_get_functiondef('public.kq_pot_models()'::regprocedure);
 anchor:=$s$('gron-black-4','Gronest noir',4000,110)$s$;
 IF strpos(def,anchor)=0 THEN RAISE EXCEPTION 'kq_repot_models_anchor'; END IF;
 EXECUTE replace(replace(def,$a$'dryRatePercent',rate$a$,$a$'dryRatePercent',rate,'sideOpening',code LIKE 'trans-%'$a$),
  anchor,$s$('trans-black-3','Gronest Transplanter noir',3000,115),
  ('trans-black-5','Gronest Transplanter noir',5000,100),('trans-grey-8','Gronest Transplanter gris',8000,90),
  ('gron-black-4','Gronest noir',4000,110)$s$);
 def:=pg_get_functiondef('public.kq_pot_offers()'::regprocedure);
 anchor:=$s$('32','180','gron-black-4',1,360)$s$;
 IF strpos(def,anchor)=0 THEN RAISE EXCEPTION 'kq_repot_offers_anchor'; END IF;
 EXECUTE replace(def,anchor,$s$('34','227','trans-black-3',1,420),('1046','3712','trans-black-5',5,2090),
  ('1091','3976','trans-black-5',10,4680),('82','444','trans-grey-8',1,590),('1090','3953','trans-grey-8',10,4680),
  ('32','180','gron-black-4',1,360)$s$);
END $catalog$;

CREATE TABLE public.kq_repot_history(
 user_id uuid NOT NULL REFERENCES public.kq_equipment_wallets(user_id) ON DELETE CASCADE,
 receipt_id uuid NOT NULL, run_id uuid NOT NULL, zone_id text NOT NULL, source_pot text NOT NULL, dest_pot text NOT NULL,
 blend_lot uuid NOT NULL, added_ml int NOT NULL CHECK(added_ml>0),
 work_hours numeric NOT NULL CHECK(work_hours>0), recorded_at timestamptz NOT NULL,
 PRIMARY KEY(user_id,receipt_id)
);
ALTER TABLE public.kq_repot_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_repot_history FROM PUBLIC,anon,authenticated,service_role;

-- Same rule for preview and execution, with measured difference in capacity
-- and game-only time advantage when removing plants from an opening pot.
CREATE FUNCTION public.kq_repot_open(p_run public.kq_runs,p_now timestamptz) RETURNS boolean
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT p_run.status='active' AND p_run.warehouse_pot_model IS NOT NULL AND p_run.campaign_id IS NULL
  AND coalesce((p_run.state->>'stageIndex')::int,-1) BETWEEN 1 AND 2
  AND p_run.state->>'phase' IS DISTINCT FROM 'complete'
  AND NOT ((p_run.state->>'stageIndex')::int=2 AND p_run.state->>'phase'='resolved')
  AND (p_run.warehouse_olla_end IS NULL OR p_run.warehouse_olla_end<=p_now);
$$;
CREATE FUNCTION public.kq_repot_hours(model jsonb,units int) RETURNS numeric
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT units*CASE WHEN model->'sideOpening'='true'::jsonb THEN 0.5 ELSE 1.5 END;
$$;

CREATE FUNCTION public.kq_repot_snapshot(p_user uuid,p_now timestamptz) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_build_object('zones',coalesce((SELECT jsonb_agg(jsonb_build_object(
   'id',z.id,'name',z.name,'sourceModel',r.warehouse_pot_model,'quantity',r.warehouse_pot_quantity,
   'workHours',public.kq_repot_hours(public.kq_pot_models()->r.warehouse_pot_model,r.warehouse_pot_quantity),
   'seedRecipe',coalesce(seed.recipe,'terreau'),'mediumRate',r.warehouse_medium_rate_percent
  ) ORDER BY z.name)
  FROM public.kq_medium_zones(p_user) z
  JOIN public.kq_runs r ON r.user_id=p_user AND r.warehouse_zone_id=z.id
  LEFT JOIN public.kq_medium_lots seed ON seed.user_id=p_user AND seed.id=r.warehouse_medium_lot_id
  WHERE public.kq_repot_open(r,p_now)),'[]'::jsonb),
 'history',coalesce((SELECT jsonb_agg(h.item) FROM (
   SELECT jsonb_build_object('zoneId',h.zone_id,'destModel',h.dest_pot,'addedMl',h.added_ml,'workHours',h.work_hours,'at',h.recorded_at) AS item
   FROM public.kq_repot_history h WHERE h.user_id=p_user ORDER BY h.recorded_at DESC,h.receipt_id DESC LIMIT 5) h),'[]'::jsonb));
$$;

CREATE FUNCTION public.kq_repot_blend_options(p_user uuid) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT coalesce(jsonb_object_agg(b.id,jsonb_build_object('recipe',b.recipe,'mediumRate',b.dry_rate_percent)),'{}'::jsonb)
 FROM public.kq_medium_lots b WHERE b.user_id=p_user AND b.remaining_ml>0;
$$;

ALTER FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) RENAME TO kq_medium_before_repot;
CREATE FUNCTION public.rpc_kq_medium(p_user_id uuid,p_request_key uuid DEFAULT NULL,p_command jsonb DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 now_at timestamptz:=clock_timestamp(); base jsonb; prior jsonb; zone text:=p_command->>'zoneId';
 dest text:=p_command->>'model'; src_info jsonb; dest_info jsonb; layout jsonb; r public.kq_runs%rowtype;
 blend public.kq_medium_lots%rowtype; seed_recipe text; needed int; used_work numeric; reserved bigint; n record;
BEGIN
 IF p_command->>'action' IS DISTINCT FROM 'repot' THEN
  base:=public.kq_medium_before_repot(p_user_id,p_request_key,p_command);
 ELSE
  IF p_user_id IS NULL OR p_request_key IS NULL THEN RAISE EXCEPTION 'kq_medium_invalid'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
  now_at:=clock_timestamp();
  SELECT command INTO prior FROM public.kq_medium_receipts WHERE user_id=p_user_id AND request_key=p_request_key;
  IF FOUND AND prior IS DISTINCT FROM p_command THEN RAISE EXCEPTION 'kq_medium_replay'; END IF;
  IF NOT FOUND THEN
   SELECT state INTO layout FROM public.kq_warehouse_layouts WHERE user_id=p_user_id;
   SELECT * INTO n FROM public.kq_warehouse_care_needs(p_user_id,now_at) a WHERE a.zone_id=zone;
   IF NOT FOUND OR layout IS NULL OR NOT public.kq_warehouse_zone_work_access(layout,zone)
    THEN RAISE EXCEPTION 'kq_repot_zone'; END IF;
   SELECT * INTO r FROM public.kq_runs WHERE id=n.run_id AND user_id=p_user_id FOR UPDATE;
   IF NOT FOUND OR public.kq_repot_open(r,now_at) IS NOT TRUE OR r.warehouse_pot_quantity IS DISTINCT FROM n.area
      OR p_command->>'expectedSource' IS DISTINCT FROM r.warehouse_pot_model
      OR p_command->'expectedArea' IS DISTINCT FROM to_jsonb(r.warehouse_pot_quantity)
      OR r.warehouse_water_at>now_at
    THEN RAISE EXCEPTION 'kq_repot_zone'; END IF;
   src_info:=public.kq_pot_models()->r.warehouse_pot_model;
   dest_info:=public.kq_pot_models()->dest;
   IF src_info IS NULL OR dest_info IS NULL OR (dest_info->>'mlPerPot')::int<=(src_info->>'mlPerPot')::int
    THEN RAISE EXCEPTION 'kq_repot_volume'; END IF;
   IF public.kq_pot_available(p_user_id,dest)<r.warehouse_pot_quantity THEN RAISE EXCEPTION 'kq_pot_stock'; END IF;
   IF coalesce(p_command->>'lotId','') !~ '^[a-fA-F0-9-]{36}$' THEN RAISE EXCEPTION 'kq_medium_invalid'; END IF;
   SELECT * INTO blend FROM public.kq_medium_lots b WHERE b.user_id=p_user_id AND b.id::text=p_command->>'lotId' FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION 'kq_medium_stock'; END IF;
   SELECT recipe INTO seed_recipe FROM public.kq_medium_lots WHERE user_id=p_user_id AND id=r.warehouse_medium_lot_id;
   IF blend.recipe IS DISTINCT FROM coalesce(seed_recipe,'terreau') OR blend.dry_rate_percent IS DISTINCT FROM r.warehouse_medium_rate_percent
    THEN RAISE EXCEPTION 'kq_repot_mix'; END IF;
   needed:=r.warehouse_pot_quantity*((dest_info->>'mlPerPot')::int-(src_info->>'mlPerPot')::int);
   SELECT coalesce(sum(volume_ml),0) INTO reserved FROM public.kq_medium_next_zones WHERE user_id=p_user_id AND lot_id=blend.id;
   IF blend.remaining_ml-reserved<needed THEN RAISE EXCEPTION 'kq_medium_stock'; END IF;
   used_work:=public.kq_repot_hours(src_info,r.warehouse_pot_quantity);
   IF used_work>12 THEN RAISE EXCEPTION 'player_work_exhausted'; END IF;
   PERFORM public.kq_player_work_charge(p_user_id,used_work);
   UPDATE public.kq_medium_lots SET remaining_ml=remaining_ml-needed WHERE user_id=p_user_id AND id=blend.id;
   UPDATE public.kq_runs SET warehouse_pot_model=dest,warehouse_pot_rate_percent=(dest_info->>'dryRatePercent')::int,
    warehouse_water_at=now_at,warehouse_water_percent=n.water,updated_at=greatest(now_at,updated_at+interval '1 microsecond')
    WHERE id=r.id AND user_id=p_user_id;
   INSERT INTO public.kq_repot_history VALUES(p_user_id,p_request_key,r.id,zone,r.warehouse_pot_model,dest,blend.id,needed,used_work,now_at);
   INSERT INTO public.kq_medium_receipts VALUES(p_user_id,p_request_key,p_command);
  END IF;
  base:=public.kq_medium_before_repot(p_user_id,NULL,NULL);
 END IF;
 IF base IS NULL THEN RETURN NULL; END IF;
 RETURN base||jsonb_build_object('repot',public.kq_repot_snapshot(p_user_id,now_at)||
  jsonb_build_object('blendOptions',public.kq_repot_blend_options(p_user_id)));
END $$;
REVOKE ALL ON FUNCTION public.kq_repot_open(public.kq_runs,timestamptz),public.kq_repot_hours(jsonb,int),
 public.kq_repot_snapshot(uuid,timestamptz),public.kq_repot_blend_options(uuid),public.kq_medium_before_repot(uuid,uuid,jsonb),
 public.rpc_kq_medium(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) TO service_role;
COMMIT;
