BEGIN;
SET LOCAL lock_timeout='3s';

-- Existing grows keep their substrate for their entire run. Only a new
-- planting or a release already validated by the dryer can use this rule.
CREATE FUNCTION public.kq_layout_transitional_bed_support(p_layout jsonb,p_zone text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE
  WHEN z->'optionCodes' ? 'SIM-SUBSTRATE-01' THEN 'SIM-SUBSTRATE-01'
  WHEN z->'optionCodes' ? 'SIM-SUBSTRATE-02' THEN 'SIM-SUBSTRATE-02'
  WHEN z->'optionCodes' ? 'SIM-SUBSTRATE-03' THEN 'SIM-SUBSTRATE-03'
 END
 FROM jsonb_array_elements(coalesce(p_layout->'zones','[]'::jsonb)) z
 WHERE z->>'id'=p_zone
 LIMIT 1;
$$;

CREATE FUNCTION public.kq_installed_legacy_bed_support(p_user uuid,p_zone text) RETURNS text
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT public.kq_layout_transitional_bed_support(w.state,p_zone)
 FROM public.kq_warehouse_layouts w WHERE w.user_id=p_user;
$$;

-- Older clients can still edit a plan via Aménager. Keep the existing rules
-- for other equipment; only the support itself cannot change mid-grow.
CREATE FUNCTION public.kq_keep_growing_bed_support() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF EXISTS (
  SELECT FROM public.kq_runs r WHERE r.user_id=OLD.user_id AND r.status='active'
   AND r.warehouse_zone_id IS NOT NULL AND NOT public.kq_bed_released_for_drying(r.state)
   AND public.kq_layout_transitional_bed_support(OLD.state,r.warehouse_zone_id) IS NOT NULL
   AND public.kq_layout_transitional_bed_support(OLD.state,r.warehouse_zone_id)
     IS DISTINCT FROM public.kq_layout_transitional_bed_support(NEW.state,r.warehouse_zone_id)
 ) THEN RAISE EXCEPTION 'warehouse_zone_busy'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_keep_growing_bed_support BEFORE UPDATE OF state ON public.kq_warehouse_layouts
 FOR EACH ROW WHEN(OLD.state IS DISTINCT FROM NEW.state) EXECUTE FUNCTION public.kq_keep_growing_bed_support();

CREATE FUNCTION public.kq_require_next_cycle_bed() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE support text;
BEGIN
 IF NEW.status<>'active' OR NEW.warehouse_zone_id IS NULL THEN RETURN NEW; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||NEW.user_id::text,0));
 support:=public.kq_installed_legacy_bed_support(NEW.user_id,NEW.warehouse_zone_id);
 IF support IN ('SIM-SUBSTRATE-02','SIM-SUBSTRATE-03') THEN RAISE EXCEPTION 'kq_bed_upgrade_required'; END IF;
 IF support='SIM-SUBSTRATE-01' AND NOT EXISTS (
   SELECT FROM public.kq_living_beds b WHERE b.user_id=NEW.user_id AND b.zone_id=NEW.warehouse_zone_id
 ) THEN RAISE EXCEPTION 'kq_bed_unfilled'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_00b_require_next_cycle_bed BEFORE INSERT ON public.kq_runs
 FOR EACH ROW EXECUTE FUNCTION public.kq_require_next_cycle_bed();

-- Keep all existing receipt conditions and occupancy rules. Broaden only
-- which installed legacy supports can be released by a valid dryer receipt.
DO $apply$
DECLARE body text; fragment constant text:='IF FOUND THEN NEW.state:=NEW.state||''{"bedReleasedForDrying":true}''::jsonb; END IF;';
BEGIN
 body:=pg_get_functiondef('public.kq_release_living_bed_at_dryer()'::regprocedure);
 IF length(body)-length(replace(body,fragment,''))<>length(fragment) THEN
  RAISE EXCEPTION 'kq_legacy_bed_release_drift';
 END IF;
 EXECUTE replace(body,fragment,
 $replacement$IF FOUND OR public.kq_installed_legacy_bed_support(OLD.user_id,OLD.warehouse_zone_id) IN ('SIM-SUBSTRATE-01','SIM-SUBSTRATE-02','SIM-SUBSTRATE-03') THEN
  NEW.state:=NEW.state||'{"bedReleasedForDrying":true}'::jsonb;
 END IF;$replacement$);
END $apply$;

CREATE FUNCTION public.kq_track_legacy_wood_after_harvest() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF OLD.status='active' AND NEW.warehouse_zone_id IS NOT NULL AND (
   NEW.status='completed' OR (NOT public.kq_bed_released_for_drying(OLD.state) AND public.kq_bed_released_for_drying(NEW.state))
 ) AND public.kq_installed_legacy_bed_support(NEW.user_id,NEW.warehouse_zone_id)='SIM-SUBSTRATE-01'
 AND NOT EXISTS(SELECT FROM public.kq_living_beds b WHERE b.user_id=NEW.user_id AND b.zone_id=NEW.warehouse_zone_id)
 THEN
  INSERT INTO public.kq_living_bed_requirements(user_id,zone_id)
   VALUES(NEW.user_id, NEW.warehouse_zone_id) ON CONFLICT DO NOTHING;
 END IF;
 RETURN NULL;
END $$;
CREATE TRIGGER kq_track_legacy_wood_after_harvest AFTER UPDATE OF state,status ON public.kq_runs
 FOR EACH ROW EXECUTE FUNCTION public.kq_track_legacy_wood_after_harvest();

-- The other wood supports are vacant; there is no crop to mutate.
INSERT INTO public.kq_living_bed_requirements(user_id,zone_id)
 SELECT w.user_id,z->>'id'
 FROM public.kq_warehouse_layouts w
 CROSS JOIN LATERAL jsonb_array_elements(coalesce(w.state->'zones','[]'::jsonb)) z
 WHERE z->>'id' IS NOT NULL AND z->'optionCodes' ? 'SIM-SUBSTRATE-01'
 AND NOT EXISTS (SELECT FROM public.kq_living_beds b WHERE b.user_id=w.user_id AND b.zone_id=z->>'id')
 AND NOT EXISTS(SELECT FROM public.kq_runs r WHERE r.user_id=w.user_id AND r.warehouse_zone_id=z->>'id'
   AND r.status='active' AND NOT public.kq_bed_released_for_drying(r.state))
 ON CONFLICT DO NOTHING;

REVOKE ALL ON FUNCTION public.kq_layout_transitional_bed_support(jsonb,text), public.kq_keep_growing_bed_support(),
 public.kq_installed_legacy_bed_support(uuid,text),
 public.kq_require_next_cycle_bed(), public.kq_track_legacy_wood_after_harvest() FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
