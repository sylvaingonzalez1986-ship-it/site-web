BEGIN;

-- SIM-SUBSTRATE-01 also occurs in older layouts. Only track installations
-- made from this migration onwards, without rewriting historical zones or lots.
CREATE TABLE public.kq_living_bed_requirements (
 user_id uuid NOT NULL REFERENCES public.kq_warehouse_layouts(user_id) ON DELETE CASCADE,
 zone_id text NOT NULL,
 PRIMARY KEY (user_id,zone_id)
);
ALTER TABLE public.kq_living_bed_requirements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_living_bed_requirements FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.kq_track_new_living_beds() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE previous jsonb:='[]'::jsonb; current_zones jsonb:=coalesce(NEW.state->'zones','[]'::jsonb);
BEGIN
 IF TG_OP='UPDATE' THEN previous:=coalesce(OLD.state->'zones','[]'::jsonb); END IF;
 DELETE FROM public.kq_living_bed_requirements r WHERE r.user_id=NEW.user_id
  AND NOT EXISTS (SELECT FROM jsonb_array_elements(current_zones) z
   WHERE z->>'id'=r.zone_id AND z->'optionCodes' ? 'SIM-SUBSTRATE-01');
 INSERT INTO public.kq_living_bed_requirements(user_id,zone_id)
 SELECT DISTINCT NEW.user_id,z->>'id' FROM jsonb_array_elements(current_zones) z
 WHERE z->>'id' IS NOT NULL AND z->'optionCodes' ? 'SIM-SUBSTRATE-01'
 AND NOT EXISTS (SELECT FROM jsonb_array_elements(previous) old_zone
  WHERE old_zone->>'id'=z->>'id' AND old_zone->'optionCodes' ? 'SIM-SUBSTRATE-01')
 ON CONFLICT DO NOTHING;
 RETURN NULL;
END $$;
CREATE TRIGGER kq_track_new_living_beds AFTER INSERT OR UPDATE OF state ON public.kq_warehouse_layouts
 FOR EACH ROW EXECUTE FUNCTION public.kq_track_new_living_beds();

CREATE OR REPLACE FUNCTION public.kq_living_bed_snapshot(p_user uuid) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_build_object('mlPerM2',250000,'springtailPriceCents',450,
  'compostFree',coalesce((SELECT public.kq_supply_count(f.units) FROM public.kq_supply_free(p_user) f WHERE f.code='CARE-TERRALBA-LC1'),0),
  'requiredZoneIds',coalesce((SELECT jsonb_agg(r.zone_id ORDER BY r.zone_id)
   FROM public.kq_living_bed_requirements r WHERE r.user_id=p_user),'[]'::jsonb),
  'beds',coalesce((SELECT jsonb_object_agg(b.zone_id,jsonb_build_object(
   'area',b.area,'volumeMl',b.area*250000,'revision',b.revision,'cycles',b.cycles,
   'mix',b.mix,'covered',b.covered,'springtails',b.springtails,'careDue',b.care_due,
   'feedReadyAt',CASE WHEN b.feed_ready_at>statement_timestamp() THEN b.feed_ready_at END,
   'reserve',least(4,b.reserve+CASE WHEN b.feed_ready_at<=statement_timestamp() THEN 2 ELSE 0 END)))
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
 IF b.feed_ready_at<=at_time THEN b.reserve:=least(4,b.reserve+2); b.feed_ready_at:=NULL; END IF;
 IF b.reserve=0 THEN RAISE EXCEPTION 'kq_bed_exhausted'; END IF;
 IF b.mix IS NOT NULL THEN
  NEW.state:=NEW.state||jsonb_build_object('livingBedRootStress',jsonb_build_object('zoneId',b.zone_id,'lossPercent',(b.mix#>>'{profile,rootStress}')::int));
  NEW.warehouse_medium_rate_percent:=greatest(70,(b.mix#>>'{profile,dryRate}')::int-CASE WHEN b.covered THEN 15 ELSE 0 END);
 ELSIF b.covered THEN NEW.warehouse_medium_rate_percent:=85; END IF;
 UPDATE public.kq_living_beds SET active_run=NEW.id,revision=b.revision+1,
  reserve=b.reserve,feed_ready_at=b.feed_ready_at WHERE user_id=b.user_id AND zone_id=b.zone_id;
 RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.kq_track_new_living_beds(),public.kq_living_bed_snapshot(uuid),public.kq_living_bed_sow() FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
