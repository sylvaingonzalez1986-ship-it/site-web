BEGIN;

CREATE TABLE public.kq_medium_ingredient_stock (
 user_id uuid NOT NULL REFERENCES public.kq_equipment_wallets(user_id) ON DELETE CASCADE,
 code text NOT NULL,
 ml bigint NOT NULL CHECK(ml>=0),
 PRIMARY KEY(user_id,code)
);
CREATE TABLE public.kq_medium_lots (
 user_id uuid NOT NULL REFERENCES public.kq_equipment_wallets(user_id) ON DELETE CASCADE,
 id uuid NOT NULL,
 recipe text NOT NULL,
 recipe_revision int NOT NULL,
 dry_rate_percent int NOT NULL CHECK(dry_rate_percent BETWEEN 70 AND 100),
 created_at timestamptz NOT NULL,
 inputs jsonb NOT NULL,
 produced_ml int NOT NULL CHECK(produced_ml>0),
 remaining_ml int NOT NULL CHECK(remaining_ml BETWEEN 0 AND produced_ml),
 PRIMARY KEY(user_id,id)
);
CREATE TABLE public.kq_medium_next_zones (
 user_id uuid NOT NULL,
 zone_id text NOT NULL,
 lot_id uuid NOT NULL,
 area int NOT NULL CHECK(area>0),
 volume_ml int NOT NULL CHECK(volume_ml>0),
 PRIMARY KEY(user_id,zone_id),
 FOREIGN KEY(user_id,lot_id) REFERENCES public.kq_medium_lots(user_id,id) ON DELETE CASCADE
);
CREATE TABLE public.kq_medium_receipts (
 user_id uuid NOT NULL REFERENCES public.kq_equipment_wallets(user_id) ON DELETE CASCADE,
 request_key uuid NOT NULL,
 command jsonb NOT NULL,
 PRIMARY KEY(user_id,request_key)
);
ALTER TABLE public.kq_medium_ingredient_stock ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kq_medium_lots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kq_medium_next_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kq_medium_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_medium_ingredient_stock FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON TABLE public.kq_medium_lots FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON TABLE public.kq_medium_next_zones FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON TABLE public.kq_medium_receipts FROM PUBLIC,anon,authenticated,service_role;
ALTER TABLE public.kq_runs ADD COLUMN warehouse_medium_lot_id uuid,
 ADD COLUMN warehouse_medium_rate_percent int NOT NULL DEFAULT 100 CHECK(warehouse_medium_rate_percent BETWEEN 70 AND 100);

-- Pack formats & normal prices are dated observations. Mixing quantities,
-- zone capacity and rates are gameplay parameters, not real-life recipes.
CREATE FUNCTION public.kq_medium_rules() RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT jsonb_build_object('revision',1,'mlPerM2',5000,'maxBatches',20,
 'ingredients',jsonb_build_object(
   'TERREAUH10',jsonb_build_object('name','Terreau Terralba','sourceId',991,'sourceVariant',4329,'packMl',25000,'priceCents',1290),
   'VERMICULITE5',jsonb_build_object('name','Vermiculite Terralba','sourceId',15,'sourceVariant',75,'packMl',5000,'priceCents',790)),
 'recipes',jsonb_build_object(
   'terreau',jsonb_build_object('name','Substrat de base','outputMl',10000,'dryRatePercent',100,'inputs',jsonb_build_object('TERREAUH10',10000)),
   'retenteur',jsonb_build_object('name','Substrat rétenteur','outputMl',10000,'dryRatePercent',80,'inputs',jsonb_build_object('TERREAUH10',9000,'VERMICULITE5',1000))));
$$;

CREATE FUNCTION public.kq_medium_zones(p_user uuid)
RETURNS TABLE(id text,name text,area int,running boolean)
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT z->>'id',coalesce(nullif(z->>'name',''),z->>'id'),(z->>'width')::int*(z->>'height')::int,EXISTS(
   SELECT FROM public.kq_runs r WHERE r.user_id=p_user AND r.status='active'
   AND (r.warehouse_zone_id=z->>'id' OR r.warehouse_zone_id IS NULL))
 FROM public.kq_warehouse_layouts w CROSS JOIN LATERAL jsonb_array_elements(w.state->'zones') z
 WHERE w.user_id=p_user AND z->'active'='true'::jsonb AND public.kq_warehouse_zone_work_access(w.state,z->>'id');
$$;

CREATE FUNCTION public.kq_medium_snapshot(p_user uuid) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_build_object('rules',public.kq_medium_rules(),'cashCents',w.cash_cents,
 'inventory',coalesce((SELECT jsonb_object_agg(code,ml) FROM public.kq_medium_ingredient_stock WHERE user_id=p_user),'{}'::jsonb),
 'zones',coalesce((SELECT jsonb_agg(jsonb_build_object('id',z.id,'name',z.name,'area',z.area,'running',z.running,
    'lotId',q.lot_id,'assignedMl',q.volume_ml,'pendingArea',q.area,'activeRatePercent',(SELECT r.warehouse_medium_rate_percent FROM public.kq_runs r WHERE r.user_id=p_user AND r.status='active' AND r.warehouse_zone_id=z.id AND r.warehouse_medium_lot_id IS NOT NULL LIMIT 1)) ORDER BY z.name)
  FROM public.kq_medium_zones(p_user) z LEFT JOIN public.kq_medium_next_zones q ON q.user_id=p_user AND z.id=q.zone_id),'[]'::jsonb),
 'lots',coalesce((SELECT jsonb_agg(d.record ORDER BY d.created_at DESC,d.id) FROM (
  SELECT b.created_at,b.id,jsonb_build_object('id',b.id,'name',coalesce(public.kq_medium_rules()#>>ARRAY['recipes',b.recipe,'name'],b.recipe),
   'remainingMl',b.remaining_ml,'dryRatePercent',b.dry_rate_percent,
   'freeMl',b.remaining_ml-coalesce((SELECT sum(q.volume_ml) FROM public.kq_medium_next_zones q WHERE q.user_id=p_user AND q.lot_id=b.id),0)) AS record
  FROM public.kq_medium_lots b WHERE b.user_id=p_user AND b.remaining_ml>0) d),'[]'::jsonb))
 FROM public.kq_equipment_wallets w WHERE w.user_id=p_user;
$$;

CREATE FUNCTION public.rpc_kq_medium(p_user_id uuid,p_request_key uuid DEFAULT NULL,p_command jsonb DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 rules jsonb:=public.kq_medium_rules(); act text:=p_command->>'action'; key text; info jsonb; prior jsonb;
 cost bigint; cash bigint; packs int; input record; zone record; lot public.kq_medium_lots%rowtype;
 z text; required int; committed bigint;
BEGIN
 IF p_user_id IS NULL THEN RAISE EXCEPTION 'kq_medium_invalid'; END IF;
 IF p_command IS NULL AND p_request_key IS NULL THEN RETURN public.kq_medium_snapshot(p_user_id); END IF;
 IF p_request_key IS NULL OR jsonb_typeof(p_command) IS DISTINCT FROM 'object' OR act IS NULL
  OR act NOT IN ('buy','blend','reserve','cancel') THEN RAISE EXCEPTION 'kq_medium_invalid'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 SELECT command INTO prior FROM public.kq_medium_receipts WHERE user_id=p_user_id AND request_key=p_request_key;
 IF FOUND THEN
  IF prior IS DISTINCT FROM p_command THEN RAISE EXCEPTION 'kq_medium_replay'; END IF;
  RETURN public.kq_medium_snapshot(p_user_id);
 END IF;
 SELECT cash_cents INTO cash FROM public.kq_equipment_wallets WHERE user_id=p_user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'kq_medium_profile'; END IF;
 IF act='buy' THEN
  key:=p_command->>'code'; info:=rules->'ingredients'->key;
  IF info IS NULL THEN RAISE EXCEPTION 'kq_medium_invalid'; END IF;
  cost:=(info->>'priceCents')::bigint;
  IF p_command->'expectedCents' IS DISTINCT FROM to_jsonb(cost) THEN RAISE EXCEPTION 'kq_medium_price'; END IF;
  IF cash<cost THEN RAISE EXCEPTION 'kq_medium_cash'; END IF;
  PERFORM public.kq_treasury_initialize(p_user_id);
  UPDATE public.kq_equipment_wallets SET cash_cents=cash_cents-cost,updated_at=clock_timestamp() WHERE user_id=p_user_id;
  INSERT INTO public.kq_medium_ingredient_stock AS s VALUES(p_user_id,key,(info->>'packMl')::bigint)
   ON CONFLICT(user_id,code) DO UPDATE SET ml=s.ml+excluded.ml;
  PERFORM public.kq_treasury_pair(p_user_id,'culture-input','warehouse-medium:'||p_request_key::text,
    clock_timestamp(),'expense_other','suspense',cost,info->>'name');
 ELSIF act='blend' THEN
  key:=p_command->>'recipe'; info:=rules->'recipes'->key;
  IF info IS NULL OR jsonb_typeof(p_command->'batches') IS DISTINCT FROM 'number'
    OR p_command->>'batches' !~ '^[1-9][0-9]?$' THEN RAISE EXCEPTION 'kq_medium_invalid'; END IF;
  packs:=(p_command->>'batches')::int;
  IF packs>(rules->>'maxBatches')::int OR p_command->'expectedRecipeRevision' IS DISTINCT FROM rules->'revision'
   THEN RAISE EXCEPTION 'kq_medium_recipe'; END IF;
  FOR input IN SELECT e.key,(e.value::int)*packs AS ml FROM jsonb_each(info->'inputs') e ORDER BY e.key LOOP
   UPDATE public.kq_medium_ingredient_stock SET ml=ml-input.ml WHERE user_id=p_user_id AND code=input.key AND ml>=input.ml;
   IF NOT FOUND THEN RAISE EXCEPTION 'kq_medium_stock'; END IF;
  END LOOP;
  INSERT INTO public.kq_medium_lots VALUES(p_user_id,p_request_key,key,(rules->>'revision')::int,(info->>'dryRatePercent')::int,
   clock_timestamp(),(SELECT jsonb_object_agg(e.key,e.value::int*packs) FROM jsonb_each(info->'inputs') e),
   (info->>'outputMl')::int*packs,(info->>'outputMl')::int*packs);
 ELSE
  z:=p_command->>'zoneId';
  IF z IS NULL OR length(btrim(z)) NOT BETWEEN 1 AND 80 THEN RAISE EXCEPTION 'kq_medium_zone'; END IF;
  IF act='cancel' THEN
   IF coalesce(p_command->>'lotId','') !~ '^[a-fA-F0-9-]{36}$' THEN RAISE EXCEPTION 'kq_medium_invalid'; END IF;
   DELETE FROM public.kq_medium_next_zones WHERE user_id=p_user_id AND zone_id=z AND lot_id::text=p_command->>'lotId';
   IF NOT FOUND THEN RAISE EXCEPTION 'kq_medium_zone_changed'; END IF;
  ELSE
   SELECT * INTO zone FROM public.kq_medium_zones(p_user_id) a WHERE a.id=z;
   IF NOT FOUND OR zone.running OR zone.area<=0 THEN RAISE EXCEPTION 'kq_medium_zone'; END IF;
   IF p_command->'expectedArea' IS DISTINCT FROM to_jsonb(zone.area) THEN RAISE EXCEPTION 'kq_medium_zone_changed'; END IF;
   IF coalesce(p_command->>'lotId','') !~ '^[a-fA-F0-9-]{36}$' THEN RAISE EXCEPTION 'kq_medium_invalid'; END IF;
   SELECT * INTO lot FROM public.kq_medium_lots b WHERE b.user_id=p_user_id AND b.id::text=p_command->>'lotId' FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION 'kq_medium_stock'; END IF;
   required:=zone.area*(rules->>'mlPerM2')::int;
   SELECT coalesce(sum(volume_ml),0) INTO committed FROM public.kq_medium_next_zones
    WHERE user_id=p_user_id AND lot_id=lot.id AND zone_id<>z;
   IF lot.remaining_ml-committed<required THEN RAISE EXCEPTION 'kq_medium_stock'; END IF;
   INSERT INTO public.kq_medium_next_zones AS q VALUES(p_user_id,z,lot.id,zone.area,required)
    ON CONFLICT(user_id,zone_id) DO UPDATE SET lot_id=excluded.lot_id,area=excluded.area,volume_ml=excluded.volume_ml;
  END IF;
 END IF;
 INSERT INTO public.kq_medium_receipts VALUES(p_user_id,p_request_key,p_command);
 RETURN public.kq_medium_snapshot(p_user_id);
END $$;

-- Removing, pausing or resizing an unplanted zone releases its reservation.
-- The blended volume was not debited yet and stays in the player's lot.
CREATE FUNCTION public.kq_medium_release_changed_zones() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT EXISTS(SELECT FROM public.kq_medium_next_zones q WHERE q.user_id=NEW.user_id) THEN RETURN NEW; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||NEW.user_id::text,0));
 DELETE FROM public.kq_medium_next_zones q WHERE q.user_id=NEW.user_id AND NOT EXISTS(
  SELECT FROM public.kq_medium_zones(NEW.user_id) z WHERE z.id=q.zone_id AND z.area=q.area);
 RETURN NEW;
END $$;
CREATE TRIGGER kq_medium_release_changed_zones AFTER UPDATE OF state ON public.kq_warehouse_layouts
 FOR EACH ROW EXECUTE FUNCTION public.kq_medium_release_changed_zones();

CREATE FUNCTION public.kq_medium_apply_at_sowing() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE plan public.kq_medium_next_zones%rowtype; actual int; modifier int;
BEGIN
 IF NEW.status<>'active' OR NEW.warehouse_zone_id IS NULL THEN RETURN NEW; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||NEW.user_id::text,0));
 SELECT * INTO plan FROM public.kq_medium_next_zones q WHERE q.user_id=NEW.user_id AND q.zone_id=NEW.warehouse_zone_id FOR UPDATE;
 IF NOT FOUND THEN RETURN NEW; END IF;
 actual:=coalesce((NEW.state#>>'{warehouse,activeAreaM2}')::int,0);
 IF actual<>plan.area THEN RAISE EXCEPTION 'kq_medium_zone_changed'; END IF;
 UPDATE public.kq_medium_lots b SET remaining_ml=remaining_ml-plan.volume_ml
  WHERE b.user_id=NEW.user_id AND b.id=plan.lot_id AND b.remaining_ml>=plan.volume_ml RETURNING b.dry_rate_percent INTO modifier;
 IF NOT FOUND THEN RAISE EXCEPTION 'kq_medium_stock'; END IF;
 NEW.warehouse_medium_lot_id:=plan.lot_id;
 NEW.warehouse_medium_rate_percent:=modifier;
 DELETE FROM public.kq_medium_next_zones q WHERE q.user_id=NEW.user_id AND q.zone_id=NEW.warehouse_zone_id;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_medium_apply_at_sowing BEFORE INSERT ON public.kq_runs
 FOR EACH ROW EXECUTE FUNCTION public.kq_medium_apply_at_sowing();

-- Existing container factors and historical runs stay intact. The saved
-- medium coefficient is applied in the care read and stage re-anchoring.
CREATE FUNCTION public.kq_medium_water_percent(level numeric,anchor_at timestamptz,stage int,at_time timestamptz,
 run_state jsonb,zone_id text,medium_rate_percent int) RETURNS numeric
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT public.kq_irrigation_water_percent(level,anchor_at,stage,anchor_at+(at_time-anchor_at)
  *(coalesce(medium_rate_percent,100)::double precision/100),run_state,zone_id);
$$;
DO $water$
DECLARE body text; before_text text; instant text;
BEGIN
 body:=replace(pg_get_functiondef('public.kq_warehouse_care_needs(uuid,timestamptz)'::regprocedure),chr(13),'');
 before_text:=$a$public.kq_irrigation_water_percent(r.warehouse_water_percent,coalesce(r.warehouse_water_at,r.started_at),
   coalesce((leader.state->>'stageIndex')::int,0),p_at,r.state,r.warehouse_zone_id)$a$;
 IF strpos(body,before_text)=0 THEN RAISE EXCEPTION 'kq_medium_needs_anchor'; END IF;
 EXECUTE replace(body,before_text,replace(replace(before_text,'kq_irrigation_water_percent','kq_medium_water_percent'),'r.warehouse_zone_id)','r.warehouse_zone_id,r.warehouse_medium_rate_percent)'));
 body:=pg_get_functiondef('public.kq_warehouse_water_before_stage()'::regprocedure);
 FOREACH instant IN ARRAY ARRAY['work_time','at'] LOOP
  before_text:='public.kq_irrigation_water_percent(level,level_at,old_stage,'||instant||',OLD.state,OLD.warehouse_zone_id)';
  IF strpos(body,before_text)=0 THEN RAISE EXCEPTION 'kq_medium_anchor'; END IF;
  body:=replace(body,before_text,'public.kq_medium_water_percent(level,level_at,old_stage,'||instant||',OLD.state,OLD.warehouse_zone_id,OLD.warehouse_medium_rate_percent)');
 END LOOP;
 EXECUTE body;
END $water$;

REVOKE ALL ON FUNCTION public.kq_medium_rules(),public.kq_medium_zones(uuid),public.kq_medium_snapshot(uuid),
 public.kq_medium_apply_at_sowing(),public.kq_medium_release_changed_zones(),public.kq_medium_water_percent(numeric,timestamptz,int,timestamptz,jsonb,text,int),
 public.rpc_kq_medium(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) TO service_role;
COMMIT;
