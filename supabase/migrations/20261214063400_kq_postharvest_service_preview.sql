BEGIN;

-- Separate the service a room is configured to provide and the actual
-- confirmed drying demand. Old counters cannot be invented from a bill.
CREATE TABLE public.kq_postharvest_service_windows (
 user_id uuid NOT NULL REFERENCES public.kq_equipment_wallets(user_id) ON DELETE CASCADE,
 fixture_key text NOT NULL,
 code text NOT NULL,
 started_at timestamptz NOT NULL,
 ended_at timestamptz,
 CHECK (ended_at IS NULL OR ended_at>=started_at),
 PRIMARY KEY(user_id,fixture_key,code,started_at)
);
CREATE UNIQUE INDEX kq_postharvest_service_open ON public.kq_postharvest_service_windows(user_id,fixture_key,code) WHERE ended_at IS NULL;
CREATE TABLE public.kq_postharvest_drying_windows (
 user_id uuid NOT NULL REFERENCES public.kq_equipment_wallets(user_id) ON DELETE CASCADE,
 run_id uuid NOT NULL,
 fixtures jsonb NOT NULL,
 starts_at timestamptz NOT NULL,
 ends_at timestamptz NOT NULL,
 CHECK (ends_at>=starts_at),
 PRIMARY KEY(user_id,run_id)
);
ALTER TABLE public.kq_postharvest_service_windows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kq_postharvest_drying_windows ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.kq_postharvest_service_windows,public.kq_postharvest_drying_windows FROM PUBLIC,anon,authenticated,service_role;

-- Only verified acquisitions get a physical identity. Pool totals remain
-- owned by the warehouse; these rows never grant inventory or change a price.
CREATE TABLE public.kq_postharvest_assets(
 user_id uuid NOT NULL REFERENCES public.kq_equipment_wallets(user_id) ON DELETE CASCADE,
 id uuid NOT NULL DEFAULT gen_random_uuid(),
 code text NOT NULL,
 paid_cents int NOT NULL CHECK(paid_cents>=0),
 purchase_request uuid NOT NULL,
 unit_ordinal int NOT NULL CHECK(unit_ordinal>0),
 acquired_at timestamptz NOT NULL,
 parked_at timestamptz,
 replaced_by uuid,
 CHECK(replaced_by IS NULL OR (bound_slot IS NULL AND parked_at IS NOT NULL AND replaced_by<>id)),
 bound_slot text,
 PRIMARY KEY(user_id,id),
 UNIQUE(user_id,purchase_request,code,unit_ordinal),
 UNIQUE(user_id,bound_slot)
);
ALTER TABLE public.kq_postharvest_assets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.kq_postharvest_assets FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.kq_postharvest_placements(plan jsonb) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT coalesce(jsonb_object_agg(slot,code),'{}'::jsonb) FROM (
   SELECT 'dry:'||(z->>'id') AS slot,z->>'deviceCode' AS code
    FROM jsonb_array_elements(coalesce(plan->'serviceZones','[]'::jsonb)) z
    WHERE plan->'dryingApplianceLayout'='1'::jsonb AND z->>'kind'='drying'
      AND public.kq_dryer_appliance(z->>'deviceCode') IS NOT NULL AND z->>'id' IS NOT NULL
   UNION ALL SELECT 'storage:'||(q->>'code'),q->>'code' FROM public.kq_storage_climate_quote(plan) q
    WHERE q->>'code' IS NOT NULL AND (q->>'areaM2')::numeric>0
 ) x
$$;

CREATE FUNCTION public.kq_postharvest_register_purchase(who uuid,key uuid,before_plan jsonb,after_plan jsonb,
 investment int, charged int,tick timestamptz) RETURNS void
LANGUAGE sql SET search_path='' AS $$
 INSERT INTO public.kq_postharvest_assets(user_id,code,paid_cents,purchase_request,unit_ordinal,acquired_at)
 SELECT who,bought.code,
  CASE WHEN investment=0 THEN 0 ELSE floor((d->>'priceCents')::numeric*charged/investment)::int END,
  key,i,tick
 FROM (SELECT e->>'code' AS code,(e->>'quantity')::int-coalesce((SELECT (o->>'quantity')::int
    FROM jsonb_array_elements(coalesce(before_plan->'equipment','[]'::jsonb)) o WHERE o->>'code'=e->>'code'),0) AS quantity
    FROM jsonb_array_elements(coalesce(after_plan->'equipment','[]'::jsonb)) e) bought
 CROSS JOIN LATERAL public.kq_warehouse_device(bought.code) d
 CROSS JOIN LATERAL generate_series(1,bought.quantity) i
 WHERE (public.kq_dryer_appliance(bought.code) IS NOT NULL OR
    d->>'kind'='climate' AND bought.code IN ('SIM-STORAGE-CLIMATE-01','SIM-STORAGE-CLIMATE-02','SIM-STORAGE-CLIMATE-03'))
  AND jsonb_typeof(d->'priceCents')='number'
  AND EXISTS(SELECT FROM public.kq_room_life_preview_accounts WHERE user_id=who)
 ON CONFLICT (user_id,purchase_request,code,unit_ordinal) DO NOTHING
$$;

CREATE FUNCTION public.kq_postharvest_bind_assets(who uuid,before_plan jsonb,after_plan jsonb,tick timestamptz)
RETURNS void LANGUAGE plpgsql SET search_path='' AS $$
DECLARE prior jsonb; next jsonb; slot record; asset uuid;
BEGIN
 IF NOT EXISTS(SELECT FROM public.kq_room_life_preview_accounts WHERE user_id=who) THEN RETURN; END IF;
 prior:=public.kq_postharvest_placements(before_plan);
 next:=public.kq_postharvest_placements(after_plan);
 IF prior=next THEN RETURN; END IF;
 UPDATE public.kq_postharvest_assets a SET bound_slot=NULL,parked_at=tick
  WHERE a.user_id=who AND a.bound_slot IS NOT NULL AND (next->>a.bound_slot) IS DISTINCT FROM a.code;
 FOR slot IN SELECT key,value FROM jsonb_each_text(next) WHERE prior->>key IS DISTINCT FROM value ORDER BY key LOOP
  -- Same saved slot is not silently assigned an invented acquisition.
  SELECT a.id INTO asset FROM public.kq_postharvest_assets a
   WHERE a.user_id=who AND a.code=slot.value AND a.bound_slot IS NULL AND a.replaced_by IS NULL
   ORDER BY a.parked_at DESC NULLS LAST,a.acquired_at,a.unit_ordinal,a.id LIMIT 1 FOR UPDATE;
  IF FOUND THEN UPDATE public.kq_postharvest_assets SET bound_slot=slot.key,parked_at=NULL WHERE user_id=who AND id=asset; END IF;
 END LOOP;
END $$;

CREATE FUNCTION public.kq_postharvest_meter_key(who uuid,slot text,model text) RETURNS text
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT coalesce((SELECT 'asset:'||a.id::text FROM public.kq_postharvest_assets a
    WHERE a.user_id=who AND a.bound_slot=slot AND a.code=model),slot)
$$;

REVOKE ALL ON FUNCTION public.kq_postharvest_placements(jsonb),
 public.kq_postharvest_register_purchase(uuid,uuid,jsonb,jsonb,int,int,timestamptz),
 public.kq_postharvest_bind_assets(uuid,jsonb,jsonb,timestamptz),
 public.kq_postharvest_meter_key(uuid,text,text) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.kq_postharvest_active_config(plan jsonb) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT coalesce(jsonb_object_agg(fixture_key,code),'{}'::jsonb) FROM (
   SELECT 'dry:'||(z->>'id') AS fixture_key,z->>'deviceCode' AS code
    FROM jsonb_array_elements(coalesce(plan->'serviceZones','[]'::jsonb)) z
    CROSS JOIN LATERAL public.kq_dryer_appliance(z->>'deviceCode') a
    WHERE plan->'dryingApplianceLayout'='1'::jsonb AND z->>'kind'='drying'
      AND plan#>ARRAY['dryingClimate',a->>'control']='true'::jsonb AND z->>'id' IS NOT NULL
      AND (a->>'control'<>'heat' OR coalesce((plan#>>'{dryingClimate,temperatureC}')::int,19)>18)
   UNION ALL
   SELECT 'storage:'||(q->>'code'),q->>'code' FROM public.kq_storage_climate_quote(plan) q
    WHERE q->>'code' IS NOT NULL AND (q->>'areaM2')::numeric>0
 ) x
$$;

CREATE FUNCTION public.kq_postharvest_sync_config(who uuid,plan jsonb,tick timestamptz) RETURNS void
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE cfg jsonb;
BEGIN
 IF NOT EXISTS(SELECT FROM public.kq_room_life_preview_accounts WHERE user_id=who) THEN RETURN; END IF;
 SELECT coalesce(jsonb_object_agg(public.kq_postharvest_meter_key(who,x.key,x.value),x.value),'{}'::jsonb)
  INTO cfg FROM jsonb_each_text(public.kq_postharvest_active_config(plan)) x;
 UPDATE public.kq_postharvest_service_windows w SET ended_at=greatest(w.started_at,tick)
  WHERE w.user_id=who AND w.ended_at IS NULL AND (cfg->>w.fixture_key) IS DISTINCT FROM w.code;
 INSERT INTO public.kq_postharvest_service_windows(user_id,fixture_key,code,started_at)
  SELECT who,f.key,f.value,tick FROM jsonb_each_text(cfg) f
  WHERE NOT EXISTS(SELECT FROM public.kq_postharvest_service_windows w
    WHERE w.user_id=who AND w.fixture_key=f.key AND w.code=f.value AND w.ended_at IS NULL)
  ON CONFLICT DO NOTHING;
END $$;

CREATE FUNCTION public.kq_postharvest_service_layout_edge() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF TG_OP='DELETE' THEN
  PERFORM public.kq_postharvest_bind_assets(OLD.user_id,OLD.state,NULL,public.kq_room_life_now());
  PERFORM public.kq_postharvest_sync_config(OLD.user_id,NULL,public.kq_room_life_now()); RETURN OLD;
 END IF;
 IF TG_OP='UPDATE' AND NEW.state IS NOT DISTINCT FROM OLD.state THEN RETURN NEW; END IF;
 PERFORM public.kq_postharvest_bind_assets(NEW.user_id,CASE WHEN TG_OP='UPDATE' THEN OLD.state END,NEW.state,public.kq_room_life_now());
 PERFORM public.kq_postharvest_sync_config(NEW.user_id,NEW.state,public.kq_room_life_now());
 RETURN NEW;
END $$;
CREATE TRIGGER kq_postharvest_service_layout_edge AFTER INSERT OR UPDATE OF state OR DELETE ON public.kq_warehouse_layouts
 FOR EACH ROW EXECUTE FUNCTION public.kq_postharvest_service_layout_edge();

CREATE FUNCTION public.kq_postharvest_service_drying_edge() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE plan jsonb; climate jsonb; methods jsonb; tick timestamptz; first_at timestamptz; ready timestamptz; factor int;
 locked_fixtures jsonb;
BEGIN
 IF TG_OP='DELETE' THEN
   UPDATE public.kq_postharvest_drying_windows w SET ends_at=greatest(w.starts_at,least(w.ends_at,public.kq_room_life_now()))
    WHERE w.user_id=OLD.user_id AND w.run_id=OLD.id AND w.ends_at>public.kq_room_life_now();
   RETURN OLD;
 END IF;
 IF NOT EXISTS(SELECT FROM public.kq_room_life_preview_accounts WHERE user_id=NEW.user_id) THEN RETURN NEW; END IF;
 IF NEW.campaign_id IS NOT NULL THEN RETURN NEW; END IF;
 tick:=public.kq_room_life_now();
 IF NEW.status::text NOT IN ('active','completed') THEN
   UPDATE public.kq_postharvest_drying_windows w SET ends_at=greatest(w.starts_at,least(w.ends_at,tick))
    WHERE w.user_id=NEW.user_id AND w.run_id=NEW.id AND w.ends_at>tick;
   RETURN NEW;
 END IF;
 IF NEW.state->>'stageIndex'<>'5' THEN RETURN NEW; END IF;
 BEGIN
   ready:=public.kq_drying_transfer_ready_at(NEW.state)::timestamptz;
 EXCEPTION WHEN invalid_datetime_format OR datetime_field_overflow THEN RETURN NEW;
 END;
 IF ready IS NULL OR NOT isfinite(ready) THEN RETURN NEW; END IF;
 IF EXISTS(SELECT FROM public.kq_postharvest_drying_windows w WHERE w.user_id=NEW.user_id AND w.run_id=NEW.id) THEN
   IF NEW.state#>'{cultureCycle,dryingReadyAt}' IS DISTINCT FROM OLD.state#>'{cultureCycle,dryingReadyAt}' THEN
     UPDATE public.kq_postharvest_drying_windows w SET ends_at=greatest(w.starts_at,ready)
      WHERE w.user_id=NEW.user_id AND w.run_id=NEW.id AND w.ends_at>tick;
   END IF;
   RETURN NEW;
 END IF;
 IF OLD.state->>'stageIndex' IS DISTINCT FROM '4' OR OLD.state->>'phase' IS DISTINCT FROM 'resolved'
    OR NEW.state->>'stageIndex' IS DISTINCT FROM '5' OR NEW.state->>'phase' IS DISTINCT FROM 'prepare' THEN RETURN NEW; END IF;
 climate:=NEW.state#>'{cultureCycle,dryingClimate}'; methods:=NEW.state#>'{cultureCycle,dryingMethod}';
 IF jsonb_typeof(climate->'appliances') IS DISTINCT FROM 'array' OR methods IS NULL THEN RETURN NEW; END IF;
 BEGIN
   factor:=CASE WHEN NEW.state#>'{cultureCycle,spedUpAt}' IS NULL THEN 1 ELSE 3 END;
   first_at:=(NEW.state#>>'{cultureCycle,harvestedAt}')::timestamptz
      + make_interval(secs=>coalesce((methods->>'preparationMinutes')::int,0)*60.0/factor);
 EXCEPTION WHEN invalid_datetime_format OR datetime_field_overflow OR invalid_text_representation OR numeric_value_out_of_range THEN RETURN NEW;
 END;
 IF first_at IS NULL OR NOT isfinite(first_at) OR ready<=greatest(tick,first_at) THEN RETURN NEW; END IF;
 SELECT w.state INTO plan FROM public.kq_warehouse_layouts w WHERE w.user_id=NEW.user_id;
 SELECT jsonb_object_agg(z->>'id',z->>'deviceCode') INTO locked_fixtures
  FROM jsonb_array_elements(coalesce(plan->'serviceZones','[]'::jsonb)) z
  CROSS JOIN LATERAL public.kq_dryer_appliance(z->>'deviceCode') a
  WHERE z->>'kind'='drying' AND climate->'appliances' ? (z->>'deviceCode')
    AND climate->(a->>'control')='true'::jsonb AND z->>'id' IS NOT NULL;
 IF locked_fixtures IS NULL THEN RETURN NEW; END IF;
 PERFORM public.kq_postharvest_sync_config(NEW.user_id,plan,tick);
 INSERT INTO public.kq_postharvest_drying_windows VALUES(NEW.user_id,NEW.id,locked_fixtures,greatest(first_at,tick),ready)
  ON CONFLICT DO NOTHING;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_postharvest_service_drying_edge AFTER UPDATE OF state,status OR DELETE ON public.kq_runs
 FOR EACH ROW EXECUTE FUNCTION public.kq_postharvest_service_drying_edge();

CREATE FUNCTION public.kq_postharvest_service_at(who uuid,plan jsonb,tick timestamptz) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 WITH ranges AS (
  SELECT w.fixture_key,w.code,
    CASE WHEN public.kq_dryer_appliance(w.code) IS NOT NULL THEN
      tstzrange(w.started_at,greatest(w.started_at,least(coalesce(w.ended_at,tick),tick)),'[)') * tstzrange(d.starts_at,d.ends_at,'[)')
    ELSE tstzrange(w.started_at,greatest(w.started_at,least(coalesce(w.ended_at,tick),tick)),'[)') END service
  FROM public.kq_postharvest_service_windows w
  LEFT JOIN public.kq_postharvest_drying_windows d ON public.kq_dryer_appliance(w.code) IS NOT NULL AND d.user_id=who
    AND EXISTS(SELECT FROM jsonb_each_text(d.fixtures) f WHERE f.value=w.code) AND d.ends_at>w.started_at
    AND d.starts_at<least(coalesce(w.ended_at,tick),tick)
  WHERE w.user_id=who AND w.started_at<least(coalesce(w.ended_at,tick),tick)
    AND (public.kq_dryer_appliance(w.code) IS NULL OR d.run_id IS NOT NULL)
 ), unified AS (
  SELECT fixture_key,code,range_agg(service) AS spans FROM ranges GROUP BY fixture_key,code
 ), totals AS (
  SELECT fixture_key,code,coalesce((SELECT floor(sum(public.kq_game_elapsed_seconds(lower(t),upper(t),public.rpc_kq_game_clock_cutover())))
   FROM unnest(spans) t),0) AS seconds FROM unified
 ), drying AS (
  SELECT z->>'id' AS id,coalesce(t.seconds,0) AS seconds FROM jsonb_array_elements(coalesce(plan->'serviceZones','[]'::jsonb)) z
  LEFT JOIN totals t ON t.fixture_key=public.kq_postharvest_meter_key(who,'dry:'||(z->>'id'),z->>'deviceCode') AND t.code=z->>'deviceCode'
  WHERE z->>'kind'='drying' AND public.kq_dryer_appliance(z->>'deviceCode') IS NOT NULL AND z->>'id' IS NOT NULL
 ), storage AS (
  SELECT jsonb_build_object('code',q->>'code','seconds',coalesce(t.seconds,0)) AS meter FROM public.kq_storage_climate_quote(plan) q
  LEFT JOIN totals t ON t.fixture_key=public.kq_postharvest_meter_key(who,'storage:'||(q->>'code'),q->>'code') AND t.code=q->>'code' WHERE q->>'code' IS NOT NULL
 )
 SELECT jsonb_build_object('drying',coalesce((SELECT jsonb_object_agg(id,seconds) FROM drying),'{}'::jsonb),
    'storage',(SELECT meter FROM storage))
    || coalesce((SELECT jsonb_build_object('assets',jsonb_object_agg(a.bound_slot,jsonb_build_object('assetId',a.id,'paidCents',a.paid_cents)))
     FROM public.kq_postharvest_assets a
     WHERE a.user_id=who AND a.bound_slot IS NOT NULL AND public.kq_postharvest_placements(plan)->>a.bound_slot=a.code
     HAVING count(*)>0),'{}'::jsonb)
 WHERE EXISTS(SELECT FROM public.kq_room_life_preview_accounts WHERE user_id=who)
$$;

CREATE FUNCTION public.rpc_kq_postharvest_service_read(p_user_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT public.kq_postharvest_service_at(p_user_id,w.state,statement_timestamp())
 FROM public.kq_warehouse_layouts w WHERE w.user_id=p_user_id
$$;
REVOKE ALL ON FUNCTION public.kq_postharvest_active_config(jsonb),public.kq_postharvest_sync_config(uuid,jsonb,timestamptz),
 public.kq_postharvest_service_layout_edge(),public.kq_postharvest_service_drying_edge(),
 public.kq_postharvest_service_at(uuid,jsonb,timestamptz),public.rpc_kq_postharvest_service_read(uuid)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_postharvest_service_read(uuid) TO service_role;

COMMIT;
