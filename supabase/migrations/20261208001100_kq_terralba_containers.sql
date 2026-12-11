BEGIN;
CREATE TABLE public.kq_pot_stock(
 user_id uuid NOT NULL REFERENCES public.kq_equipment_wallets(user_id) ON DELETE CASCADE,
 model text NOT NULL, quantity int NOT NULL CHECK(quantity>0), PRIMARY KEY(user_id,model)
);
CREATE TABLE public.kq_pot_next_zones(
 user_id uuid NOT NULL, zone_id text NOT NULL, model text NOT NULL,
 quantity int NOT NULL CHECK(quantity BETWEEN 1 AND 1000),
 PRIMARY KEY(user_id,zone_id), FOREIGN KEY(user_id,model) REFERENCES public.kq_pot_stock(user_id,model)
);
ALTER TABLE public.kq_pot_stock ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kq_pot_next_zones ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_pot_stock,public.kq_pot_next_zones FROM PUBLIC,anon,authenticated,service_role;

ALTER TABLE public.kq_runs ADD COLUMN warehouse_pot_model text,
 ADD COLUMN warehouse_pot_quantity int NOT NULL DEFAULT 0 CHECK(warehouse_pot_quantity BETWEEN 0 AND 1000),
 ADD COLUMN warehouse_pot_rate_percent int NOT NULL DEFAULT 100 CHECK(warehouse_pot_rate_percent BETWEEN 70 AND 125);

-- Supplier formats/prices and the game dry-down curve are separate.
CREATE FUNCTION public.kq_pot_models() RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT jsonb_object_agg(code,jsonb_build_object('name',name,'mlPerPot',ml,'dryRatePercent',rate))
 FROM (VALUES
 ('gron-black-4','Gronest noir',4000,110),('gron-grey-4','Gronest gris',4000,110),
 ('root-brown-38','Root Pouch marron',3800,112),('root-black-38','Root Pouch noir',3800,112),
 ('root-blue-8','Root Pouch bleu',8000,90),('root-forest-8','Root Pouch vert',8000,90),
 ('root-grey-8','Root Pouch gris',8000,90),('root-handled-16','Root Pouch noir à poignées',16000,78),
 ('root-red-16','Root Pouch rouge',16000,78)
 ) x(code,name,ml,rate);
$$;
CREATE FUNCTION public.kq_pot_offers() RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT jsonb_object_agg(source || '-' || variant,jsonb_build_object('sourceId',source::int,'sourceVariant',variant::int,
  'model',model,'quantity',count,'priceCents',price))
 FROM (VALUES
 ('32','180','gron-black-4',1,360),('992','3827','gron-black-4',10,3240),
 ('81','421','gron-grey-4',1,360),('1086','3848','gron-grey-4',10,3240),
 ('31','2323','root-brown-38',1,280),('39','2317','root-black-38',1,280),
 ('771','4722','root-blue-8',1,340),('78','2116','root-forest-8',1,340),('769','2647','root-grey-8',1,340),
 ('776','2843','root-handled-16',1,640),('772','4453','root-red-16',1,640)
 ) v(source,variant,model,count,price);
$$;

CREATE FUNCTION public.kq_pot_needed_substrate(p_user uuid,p_zone text,p_area int) RETURNS int
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT p_area*coalesce((SELECT (public.kq_pot_models()->q.model->>'mlPerPot')::int FROM public.kq_pot_next_zones q
   WHERE user_id=p_user AND zone_id=p_zone AND quantity=p_area),(public.kq_medium_rules()->>'mlPerM2')::int);
$$;

CREATE FUNCTION public.kq_pot_available(p_user uuid,p_model text,p_exclude_zone text DEFAULT NULL) RETURNS bigint
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT coalesce((SELECT quantity FROM public.kq_pot_stock WHERE user_id=p_user AND model=p_model),0)
 -coalesce((SELECT sum(quantity) FROM public.kq_pot_next_zones WHERE user_id=p_user AND model=p_model
    AND zone_id IS DISTINCT FROM p_exclude_zone),0)
 -coalesce((SELECT sum(warehouse_pot_quantity) FROM public.kq_runs WHERE user_id=p_user AND warehouse_pot_model=p_model AND status='active'),0);
$$;

CREATE FUNCTION public.kq_pot_apply_at_sowing() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE choice public.kq_pot_next_zones%rowtype; actual int; model jsonb;
BEGIN
 IF NEW.status<>'active' OR NEW.warehouse_zone_id IS NULL THEN RETURN NEW; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||NEW.user_id::text,0));
 SELECT * INTO choice FROM public.kq_pot_next_zones WHERE user_id=NEW.user_id AND zone_id=NEW.warehouse_zone_id FOR UPDATE;
 IF NOT FOUND THEN RETURN NEW; END IF;
 actual:=coalesce((NEW.state#>>'{warehouse,activeAreaM2}')::int,0);
 model:=public.kq_pot_models()->choice.model;
 IF actual<>choice.quantity OR model IS NULL OR public.kq_pot_available(NEW.user_id,choice.model,choice.zone_id)<actual
  THEN RAISE EXCEPTION 'kq_pot_changed'; END IF;
 NEW.warehouse_pot_model:=choice.model;
 NEW.warehouse_pot_quantity:=actual;
 NEW.warehouse_pot_rate_percent:=(model->>'dryRatePercent')::int;
 DELETE FROM public.kq_pot_next_zones WHERE user_id=NEW.user_id AND zone_id=NEW.warehouse_zone_id;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_00_apply_pots_at_sowing BEFORE INSERT ON public.kq_runs
 FOR EACH ROW EXECUTE FUNCTION public.kq_pot_apply_at_sowing();

CREATE FUNCTION public.kq_pot_release_changed_zones() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT EXISTS(SELECT FROM public.kq_pot_next_zones q WHERE q.user_id=NEW.user_id) THEN RETURN NEW; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||NEW.user_id::text,0));
 DELETE FROM public.kq_pot_next_zones q WHERE q.user_id=NEW.user_id AND NOT EXISTS(
  SELECT FROM public.kq_medium_zones(NEW.user_id) z WHERE z.id=q.zone_id AND z.area=q.quantity);
 RETURN NEW;
END $$;
CREATE TRIGGER kq_pot_release_changed_zones AFTER UPDATE OF state ON public.kq_warehouse_layouts
 FOR EACH ROW EXECUTE FUNCTION public.kq_pot_release_changed_zones();

DO $hooks$
DECLARE body text; fragment text;
BEGIN
 -- Reserve the selected container's volume, maintaining existing no-pot saves.
 body:=pg_get_functiondef('public.kq_medium_before_olla(uuid,uuid,jsonb)'::regprocedure);
 fragment:=$p$required:=zone.area*(rules->>'mlPerM2')::int;$p$;
 IF strpos(body,fragment)=0 THEN RAISE EXCEPTION 'kq_pot_substrate_anchor'; END IF;
 EXECUTE replace(body,fragment,'required:=public.kq_pot_needed_substrate(p_user_id,z,zone.area);');

 body:=pg_get_functiondef('public.kq_warehouse_care_needs(uuid,timestamptz)'::regprocedure);
 fragment:='r.warehouse_medium_rate_percent,r.warehouse_olla_start';
 IF strpos(body,fragment)=0 THEN RAISE EXCEPTION 'kq_pot_water_anchor'; END IF;
 EXECUTE replace(body,fragment,'round(r.warehouse_medium_rate_percent*r.warehouse_pot_rate_percent/100.0)::int,r.warehouse_olla_start');
 body:=pg_get_functiondef('public.kq_warehouse_water_before_stage()'::regprocedure);
 fragment:='OLD.warehouse_medium_rate_percent,OLD.warehouse_olla_start';
 IF strpos(body,fragment)=0 THEN RAISE EXCEPTION 'kq_pot_stage_anchor'; END IF;
 EXECUTE replace(body,fragment,'round(OLD.warehouse_medium_rate_percent*OLD.warehouse_pot_rate_percent/100.0)::int,OLD.warehouse_olla_start');
END $hooks$;

CREATE FUNCTION public.kq_pot_snapshot(p_user uuid) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_build_object('models',public.kq_pot_models(),'offers',public.kq_pot_offers(),
 'stock',coalesce((SELECT jsonb_object_agg(s.model,jsonb_build_object('total',s.quantity,'free',public.kq_pot_available(p_user,s.model)))
   FROM public.kq_pot_stock s WHERE s.user_id=p_user),'{}'::jsonb),
 'zones',coalesce((SELECT jsonb_object_agg(z.id,jsonb_build_object('nextModel',q.model,'requiredMl',public.kq_pot_needed_substrate(p_user,z.id,z.area),
  'runningModel',(SELECT r.warehouse_pot_model FROM public.kq_runs r WHERE r.user_id=p_user AND r.status='active'
                    AND r.warehouse_zone_id=z.id AND r.warehouse_pot_model IS NOT NULL LIMIT 1)))
   FROM public.kq_medium_zones(p_user) z LEFT JOIN public.kq_pot_next_zones q ON q.user_id=p_user AND q.zone_id=z.id),'{}'::jsonb));
$$;

ALTER FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) RENAME TO kq_medium_before_pots;
CREATE FUNCTION public.rpc_kq_medium(p_user_id uuid,p_request_key uuid DEFAULT NULL,p_command jsonb DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE act text:=p_command->>'action'; key text:=p_command->>'offer'; pot_model text:=p_command->>'model'; z text:=p_command->>'zoneId';
 offer jsonb; info jsonb; prior jsonb; base jsonb; zone record; cost int; balance bigint; units int;
BEGIN
 IF act IS DISTINCT FROM 'buy-pots' AND act IS DISTINCT FROM 'reserve-pots' AND act IS DISTINCT FROM 'cancel-pots' THEN
  base:=public.kq_medium_before_pots(p_user_id,p_request_key,p_command);
  IF base IS NULL THEN RETURN NULL; END IF;
  RETURN base||jsonb_build_object('pots',public.kq_pot_snapshot(p_user_id));
 END IF;
 IF p_user_id IS NULL OR p_request_key IS NULL THEN RAISE EXCEPTION 'kq_medium_invalid'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 SELECT command INTO prior FROM public.kq_medium_receipts WHERE user_id=p_user_id AND request_key=p_request_key;
 IF FOUND THEN
  IF prior IS DISTINCT FROM p_command THEN RAISE EXCEPTION 'kq_medium_replay'; END IF;
  RETURN public.kq_medium_before_pots(p_user_id,NULL,NULL)||jsonb_build_object('pots',public.kq_pot_snapshot(p_user_id));
 END IF;
 SELECT cash_cents INTO balance FROM public.kq_equipment_wallets WHERE user_id=p_user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'kq_medium_profile'; END IF;
 IF act='buy-pots' THEN
  offer:=public.kq_pot_offers()->key;
  IF offer IS NULL THEN RAISE EXCEPTION 'kq_medium_invalid'; END IF;
  pot_model:=offer->>'model'; info:=public.kq_pot_models()->pot_model;
  cost:=(offer->>'priceCents')::int; units:=(offer->>'quantity')::int;
  IF p_command->'expectedCents' IS DISTINCT FROM to_jsonb(cost) THEN RAISE EXCEPTION 'kq_medium_price'; END IF;
  IF balance<cost THEN RAISE EXCEPTION 'kq_medium_cash'; END IF;
  PERFORM public.kq_treasury_initialize(p_user_id);
  UPDATE public.kq_equipment_wallets SET cash_cents=cash_cents-cost,updated_at=clock_timestamp() WHERE user_id=p_user_id;
  INSERT INTO public.kq_pot_stock AS p VALUES(p_user_id,pot_model,units) ON CONFLICT(user_id,model)
   DO UPDATE SET quantity=p.quantity+excluded.quantity;
  PERFORM public.kq_treasury_pair(p_user_id,'culture-input','warehouse-pots:'||p_request_key::text,
    clock_timestamp(),'expense_other','suspense',cost,info->>'name');
 ELSE
  SELECT * INTO zone FROM public.kq_medium_zones(p_user_id) a WHERE a.id=z;
  IF NOT FOUND OR zone.running OR zone.area<1 THEN RAISE EXCEPTION 'kq_pot_changed'; END IF;
  IF EXISTS(SELECT FROM public.kq_medium_next_zones WHERE user_id=p_user_id AND zone_id=z)
    THEN RAISE EXCEPTION 'kq_pot_substrate_reserved'; END IF;
  IF act='cancel-pots' THEN
   DELETE FROM public.kq_pot_next_zones WHERE user_id=p_user_id AND zone_id=z AND kq_pot_next_zones.model=p_command->>'model';
   IF NOT FOUND THEN RAISE EXCEPTION 'kq_pot_changed'; END IF;
  ELSE
   IF public.kq_pot_models()->pot_model IS NULL OR p_command->'expectedArea' IS DISTINCT FROM to_jsonb(zone.area)
     THEN RAISE EXCEPTION 'kq_pot_changed'; END IF;
   IF public.kq_pot_available(p_user_id,pot_model,z)<zone.area THEN RAISE EXCEPTION 'kq_pot_stock'; END IF;
   INSERT INTO public.kq_pot_next_zones AS q VALUES(p_user_id,z,pot_model,zone.area)
    ON CONFLICT(user_id,zone_id) DO UPDATE SET model=excluded.model,quantity=excluded.quantity;
  END IF;
 END IF;
 INSERT INTO public.kq_medium_receipts VALUES(p_user_id,p_request_key,p_command);
 RETURN public.kq_medium_before_pots(p_user_id,NULL,NULL)||jsonb_build_object('pots',public.kq_pot_snapshot(p_user_id));
END $$;
REVOKE ALL ON FUNCTION public.kq_pot_models(),public.kq_pot_offers(),public.kq_pot_needed_substrate(uuid,text,int),
 public.kq_pot_available(uuid,text,text),public.kq_pot_apply_at_sowing(),public.kq_pot_release_changed_zones(),public.kq_pot_snapshot(uuid),
 public.kq_medium_before_pots(uuid,uuid,jsonb),public.rpc_kq_medium(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) TO service_role;
COMMIT;
