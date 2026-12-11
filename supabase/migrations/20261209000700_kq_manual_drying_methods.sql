BEGIN;
SET LOCAL lock_timeout='5s';

CREATE FUNCTION public.kq_drying_method_capacity(layout jsonb, method text) RETURNS numeric
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE WHEN layout->'postHarvestLayout' IS DISTINCT FROM '1'::jsonb THEN 0
 ELSE public.kq_warehouse_drying_capacity_grams(jsonb_set(layout,'{serviceZones}',(
   SELECT coalesce(jsonb_agg(z),'[]') FROM jsonb_array_elements(coalesce(layout->'serviceZones','[]')) z
   WHERE z->>'kind'='drying' AND CASE method
     WHEN 'net-dry-trim' THEN z->>'deviceCode'='SJ-DRYIT90'
     WHEN 'rack-wet-trim' THEN z->>'deviceCode' IN ('SIM-DRYING-02','SIM-DRYING-03') ELSE false END
 ))) END;
$$;

-- Runs after kq_freeze_drying_climate: the historical projection remains intact.
-- The extra receipt identifies a newly chosen route, reserves its support and
-- holds the new authoritative deadline without changing the historical format.
CREATE FUNCTION public.kq_freeze_drying_method() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE method text:=NEW.state->>'requestedDryingMethod'; layout jsonb; original jsonb; climate jsonb;
 cycle jsonb; capacity integer; grams integer; occupied numeric; volume integer; minutes integer; prep integer;
 loss integer; started timestamptz; factor integer; watts integer;
BEGIN
 NEW.state:=NEW.state-'requestedDryingMethod';
 IF OLD.state#>'{cultureCycle,dryingMethod}' IS NOT NULL THEN
  IF method IS NOT NULL THEN RAISE EXCEPTION 'kq_drying_method_unavailable'; END IF;
  IF NEW.state ? 'cultureCycle' THEN
   NEW.state:=jsonb_set(NEW.state,'{cultureCycle,dryingMethod}',OLD.state#>'{cultureCycle,dryingMethod}');
  END IF;
  RETURN NEW;
 END IF;
 NEW.state:=NEW.state#-'{cultureCycle,dryingMethod}';
 IF method IS NULL THEN RETURN NEW; END IF;
 IF method NOT IN ('net-dry-trim','rack-wet-trim') OR NEW.campaign_id IS NOT NULL
  OR OLD.state->>'stageIndex' IS DISTINCT FROM '4' OR OLD.state->>'phase' IS DISTINCT FROM 'resolved'
  OR NEW.state->>'stageIndex' IS DISTINCT FROM '5' OR NEW.state->>'phase' IS DISTINCT FROM 'prepare'
 THEN RAISE EXCEPTION 'kq_drying_method_unavailable'; END IF;

 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||NEW.user_id::text,0));
 SELECT w.state INTO layout FROM public.kq_warehouse_layouts w WHERE w.user_id=NEW.user_id;
 cycle:=NEW.state->'cultureCycle';
 original:=cycle->'dryingClimate';
 capacity:=round(public.kq_drying_method_capacity(layout,method));
 IF original->'version' IS DISTINCT FROM '2'::jsonb OR capacity IS NULL OR capacity<=0
 THEN RAISE EXCEPTION 'kq_drying_method_unavailable'; END IF;
 grams:=(original#>>'{load,estimatedDryGrams}')::integer;
 volume:=(original#>>'{load,roomM3}')::integer;

 -- Lots without a recorded support and staff reservations are conservatively
 -- counted against either support. Explicit lots only use their own pool.
 SELECT coalesce(sum(CASE WHEN r.status::text='active' THEN coalesce(
     (r.state#>>'{cultureCycle,dryingMethod,reservedGrams}')::numeric,(r.state#>>'{warehouse,estimatedHarvestGrams}')::numeric,0)
   ELSE greatest(coalesce((r.state#>>'{cultureCycle,dryingMethod,reservedGrams}')::numeric,0),
     coalesce((r.state->>'harvestGrams')::numeric,0)) END),0) INTO occupied
 FROM public.kq_runs r WHERE r.user_id=NEW.user_id AND r.id<>NEW.id
   AND (r.state#>>'{cultureCycle,dryingMethod,code}' IS NULL OR r.state#>>'{cultureCycle,dryingMethod,code}'=method)
   AND ((r.status::text='active' AND r.state->>'stageIndex'='5')
     OR (r.status::text='completed' AND public.kq_drying_requires_transfer(r.state)
       AND EXISTS(SELECT 1 FROM public.kq_flowers f WHERE f.run_id=r.id AND f.status::text='available'
         AND NOT EXISTS(SELECT 1 FROM public.kq_storage_lots s WHERE s.flower_id=f.id))));
 occupied:=occupied+coalesce((public.kq_staff_production_reservation(NEW.user_id)#>>'{facility,dryingCapacityGrams}')::numeric,0);
 IF occupied+grams>capacity THEN RAISE EXCEPTION 'kq_drying_method_no_space'; END IF;

 climate:=public.kq_drying_load_projection(layout->'dryingClimate',grams,capacity,volume);
 IF climate->'version' IS DISTINCT FROM '2'::jsonb THEN RAISE EXCEPTION 'kq_drying_method_unavailable'; END IF;
 prep:=CASE method WHEN 'rack-wet-trim' THEN 30 ELSE 0 END;
 minutes:=greatest(120,(climate->>'baseMinutes')::integer+CASE method WHEN 'rack-wet-trim' THEN -60 ELSE 60 END);
 loss:=CASE method WHEN 'rack-wet-trim' THEN 6 ELSE 2 END
  +CASE WHEN (climate->>'heat')::boolean THEN 5 ELSE 0 END
  +CASE WHEN grams*4>=capacity*3 THEN 3 ELSE 0 END;
 watts:=450*(climate->>'heat')::boolean::integer+200*(climate->>'dehumidify')::boolean::integer
  +45*(climate->>'airflow')::boolean::integer;
 started:=(cycle->>'harvestedAt')::timestamptz;
 factor:=CASE WHEN cycle ? 'spedUpAt' THEN 3 ELSE 1 END;
 cycle:=cycle||jsonb_build_object('dryingClimate',climate,'dryingMethod',jsonb_build_object(
   'version',1,'code',method,'preparationMinutes',prep,'dryingMinutes',minutes,
   'aromaLoss',loss,'reservedGrams',grams,'activeWh',round(watts*minutes/60.0)::integer),
  'dryingReadyAt',to_char((started+make_interval(secs=>(prep+minutes)*60/factor)) AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));
 NEW.state:=jsonb_set(NEW.state,'{cultureCycle}',cycle);
 RETURN NEW;
END $$;
CREATE TRIGGER kq_zz_freeze_drying_method BEFORE UPDATE OF state ON public.kq_runs
 FOR EACH ROW EXECUTE FUNCTION public.kq_freeze_drying_method();

-- Do not remove the last fitting from under an already booked lot. A lot
-- waiting for storage is still using its support.
CREATE FUNCTION public.kq_guard_drying_method_fittings() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE method text; capacity numeric; occupied numeric;
BEGIN
 IF NEW.state->'serviceZones' IS NOT DISTINCT FROM OLD.state->'serviceZones'
  AND NEW.state->'postHarvestLayout' IS NOT DISTINCT FROM OLD.state->'postHarvestLayout' THEN RETURN NEW; END IF;
 FOREACH method IN ARRAY ARRAY['net-dry-trim','rack-wet-trim'] LOOP
  capacity:=public.kq_drying_method_capacity(NEW.state,method);
  IF capacity>=public.kq_drying_method_capacity(OLD.state,method) THEN CONTINUE; END IF;
  SELECT coalesce(sum(greatest(coalesce((r.state#>>'{cultureCycle,dryingMethod,reservedGrams}')::numeric,0),
    coalesce((r.state->>'harvestGrams')::numeric,0))),0) INTO occupied
   FROM public.kq_runs r WHERE r.user_id=NEW.user_id AND r.state#>>'{cultureCycle,dryingMethod,code}'=method
    AND ((r.status::text='active' AND r.state->>'stageIndex'='5')
     OR (r.status::text='completed' AND EXISTS(SELECT 1 FROM public.kq_flowers f WHERE f.run_id=r.id
      AND f.status::text='available' AND NOT EXISTS(SELECT 1 FROM public.kq_storage_lots s WHERE s.flower_id=f.id))));
  IF occupied>capacity THEN RAISE EXCEPTION 'kq_drying_method_support_busy'; END IF;
 END LOOP;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_guard_drying_method_fittings BEFORE UPDATE OF state ON public.kq_warehouse_layouts
 FOR EACH ROW EXECUTE FUNCTION public.kq_guard_drying_method_fittings();

-- Same trim register used by workshop and jury. Do not invent a separate bonus,
-- a second job or an analysis. The early preparation elapsed before completion.
DO $$
DECLARE body text:=pg_get_functiondef('public.kq_staff_trim_after_harvest()'::regprocedure);
 anchor text:=$a$ INSERT INTO public.kq_staff_trim_lots(flower_id,user_id,total_grams,completed_grams,completed_work,mode,completed_at)$a$;
 patch text:=$a$
 IF EXISTS(SELECT 1 FROM public.kq_runs r WHERE r.id=NEW.run_id AND r.user_id=NEW.owner_id
   AND r.state#>>'{cultureCycle,dryingMethod,code}'='rack-wet-trim') THEN
   INSERT INTO public.kq_staff_trim_lots(flower_id,user_id,total_grams,completed_grams,completed_work,mode,completed_at)
   VALUES(NEW.id,NEW.owner_id,grams,grams,6,'manual',now());
   RETURN NEW;
 END IF;
$a$;
BEGIN
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_wet_trim_trigger_changed'; END IF;
 EXECUTE replace(body,anchor,patch||anchor);
END $$;

REVOKE ALL ON FUNCTION public.kq_drying_method_capacity(jsonb,text),public.kq_freeze_drying_method(),
 public.kq_guard_drying_method_fittings() FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
