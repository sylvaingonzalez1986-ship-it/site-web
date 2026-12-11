BEGIN;

-- Saved once per new manual lot. A layout change never rewrites a run.
CREATE TABLE public.kq_dryer_air_journal (
 run_id uuid PRIMARY KEY REFERENCES public.kq_runs(id) ON DELETE CASCADE,
 user_id uuid NOT NULL,
 drying_start timestamptz NOT NULL,
 drying_end timestamptz NOT NULL CHECK(drying_end>drying_start),
 initial_layout jsonb NOT NULL,
 current_profile jsonb NOT NULL,
 changed_at timestamptz NOT NULL,
 elapsed_ppm integer NOT NULL DEFAULT 0 CHECK(elapsed_ppm BETWEEN 0 AND 1000000),
 past_exposure bigint NOT NULL DEFAULT 0 CHECK(past_exposure BETWEEN 0 AND 200000000),
 changes integer NOT NULL DEFAULT 0 CHECK(changes>=0)
);
CREATE INDEX kq_dryer_air_journal_user_end ON public.kq_dryer_air_journal(user_id,drying_end);
ALTER TABLE public.kq_dryer_air_journal ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_dryer_air_journal FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.kq_dryer_journal_now() RETURNS timestamptz
LANGUAGE sql VOLATILE SET search_path='' AS $$ SELECT clock_timestamp() $$;

CREATE FUNCTION public.kq_dryer_fan_signature(layout jsonb) RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_array(z->'x',z->'y') ORDER BY (z->>'x')::int,(z->>'y')::int),'[]'::jsonb)
 FROM jsonb_array_elements(coalesce(layout->'serviceZones','[]')) z
 WHERE z->>'kind'='drying' AND public.kq_dryer_appliance(z->>'deviceCode')->>'control'='airflow';
$$;

-- Reuse the initial fittings, not newly moved furniture. We still need a later
-- design decision on which individual support holds each active lot.
CREATE FUNCTION public.kq_dryer_with_changed_fans(old_layout jsonb,new_layout jsonb) RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT old_layout||jsonb_build_object('serviceZones',coalesce(jsonb_agg(z),'[]'::jsonb))
 FROM (
  SELECT z FROM jsonb_array_elements(coalesce(old_layout->'serviceZones','[]')) z
   WHERE NOT(coalesce(z->>'kind'='drying' AND public.kq_dryer_appliance(z->>'deviceCode')->>'control'='airflow',false))
  UNION ALL
  SELECT z FROM jsonb_array_elements(coalesce(new_layout->'serviceZones','[]')) z
   WHERE z->>'kind'='drying' AND public.kq_dryer_appliance(z->>'deviceCode')->>'control'='airflow'
 ) resolved;
$$;

CREATE FUNCTION public.kq_dryer_journal_register() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE cycle jsonb:=NEW.state->'cultureCycle'; begins timestamptz; ends timestamptz; plan jsonb;
BEGIN
 IF NEW.campaign_id IS NOT NULL OR OLD.state->>'stageIndex' IS DISTINCT FROM '4'
  OR NEW.state->>'stageIndex' IS DISTINCT FROM '5'
  OR NEW.state->>'phase' IS DISTINCT FROM 'prepare'
  OR cycle->'dryingAir' IS NULL OR cycle->'dryingMethod' IS NULL THEN RETURN NEW; END IF;
 begins:=(cycle->>'harvestedAt')::timestamptz
   +make_interval(secs=>coalesce((cycle#>>'{dryingMethod,preparationMinutes}')::int,0)*60.0/
    CASE WHEN cycle ? 'spedUpAt' THEN 3 ELSE 1 END);
 ends:=(cycle->>'dryingReadyAt')::timestamptz;
 IF begins IS NULL OR ends IS NULL OR ends<=begins THEN RETURN NEW; END IF;
 SELECT jsonb_build_object('postHarvestLayout',state->'postHarvestLayout','dryingApplianceLayout',state->'dryingApplianceLayout',
  'serviceZones',coalesce((SELECT jsonb_agg(z) FROM jsonb_array_elements(coalesce(state->'serviceZones','[]')) z
    WHERE z->>'kind'='drying' AND coalesce(public.kq_dryer_appliance(z->>'deviceCode')->>'control','')<>'airflow'),'[]'::jsonb))
 INTO plan FROM public.kq_warehouse_layouts WHERE user_id=NEW.user_id;
 IF plan IS NULL THEN RETURN NEW; END IF;
 INSERT INTO public.kq_dryer_air_journal(run_id,user_id,drying_start,drying_end,initial_layout,current_profile,changed_at)
  VALUES(NEW.id,NEW.user_id,begins,ends,plan,cycle->'dryingAir',begins) ON CONFLICT(run_id) DO NOTHING;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_dryer_journal_register AFTER UPDATE OF state ON public.kq_runs
 FOR EACH ROW EXECUTE FUNCTION public.kq_dryer_journal_register();

CREATE FUNCTION public.kq_dryer_journal_layout_change() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE j record; projection jsonb; tick timestamptz; position_ppm integer;
BEGIN
 IF public.kq_dryer_fan_signature(OLD.state)=public.kq_dryer_fan_signature(NEW.state)
  THEN RETURN NEW; END IF;
 tick:=public.kq_dryer_journal_now();
 FOR j IN SELECT a.*,r.state#>'{cultureCycle,dryingClimate}' AS climate,r.state#>>'{cultureCycle,dryingMethod,code}' AS method
 FROM public.kq_dryer_air_journal a JOIN public.kq_runs r ON r.id=a.run_id AND r.user_id=a.user_id
 WHERE a.user_id=NEW.user_id AND tick<a.drying_end AND r.status='active'
 AND r.state->>'stageIndex'='5' AND r.state->>'phase' IS DISTINCT FROM 'complete'
 ORDER BY a.run_id FOR UPDATE OF a LOOP
  projection:=public.kq_dryer_spatial_projection(public.kq_dryer_with_changed_fans(j.initial_layout,NEW.state),j.method,j.climate);
  IF projection IS NULL OR projection=j.current_profile OR (tick<j.changed_at AND j.elapsed_ppm>0) THEN CONTINUE; END IF;
  position_ppm:=greatest(j.elapsed_ppm,least(1000000,
   floor(1000000*extract(epoch FROM(tick-j.drying_start))/extract(epoch FROM(j.drying_end-j.drying_start))))::int);
  UPDATE public.kq_dryer_air_journal SET
   past_exposure=j.past_exposure+(j.current_profile->>'spoilagePermille')::bigint*(position_ppm-j.elapsed_ppm),
   elapsed_ppm=position_ppm,changed_at=greatest(tick,j.drying_start),current_profile=projection,changes=j.changes+1
  WHERE run_id=j.run_id;
 END LOOP;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_dryer_journal_layout_change AFTER UPDATE OF state ON public.kq_warehouse_layouts
 FOR EACH ROW EXECUTE FUNCTION public.kq_dryer_journal_layout_change();

-- One trusted read: evaluates the persisted intervals without writing.
CREATE FUNCTION public.rpc_kq_dryer_journal_preview(p_user_id uuid,p_run_id uuid)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 WITH owned AS (
  SELECT a.*,r.state#>>'{cultureCycle,dryingMethod,reservedGrams}' AS grams,
  greatest(a.elapsed_ppm,least(1000000,greatest(0,
    floor(1000000*extract(epoch FROM(public.kq_dryer_journal_now()-a.drying_start))
      /extract(epoch FROM(a.drying_end-a.drying_start)))))::int) AS current_ppm
  FROM public.kq_dryer_air_journal a JOIN public.kq_runs r ON r.id=a.run_id AND r.user_id=a.user_id
  WHERE a.user_id=p_user_id AND a.run_id=p_run_id
 )
 SELECT jsonb_build_object('runId',run_id,'elapsedPpm',current_ppm,'throughAt',changed_at,'changes',changes,
 'profile',current_profile,
 'incurredExposure',past_exposure+(current_profile->>'spoilagePermille')::bigint*(current_ppm-elapsed_ppm),
 'projectedExposure',past_exposure+(current_profile->>'spoilagePermille')::bigint*(1000000-elapsed_ppm),
 'incurredLostGrams',round(grams::numeric*(past_exposure+(current_profile->>'spoilagePermille')::bigint*(current_ppm-elapsed_ppm))/1000000000,1),
 'projectedLostGrams',round(grams::numeric*(past_exposure+(current_profile->>'spoilagePermille')::bigint*(1000000-elapsed_ppm))/1000000000,1))
 FROM owned;
$$;

-- Only finish after the journal window. The authoritative guard reuses the
-- exact integrated rate; historic runs keep their original frozen rate.
CREATE FUNCTION public.kq_dryer_journal_expected_loss(p_owner uuid,p_run uuid,p_gross numeric,p_frozen_rate integer)
RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE journal public.kq_dryer_air_journal%ROWTYPE; projected bigint;
BEGIN
 SELECT * INTO journal FROM public.kq_dryer_air_journal WHERE run_id=p_run AND user_id=p_owner FOR UPDATE;
 IF NOT FOUND THEN RETURN round(p_gross*p_frozen_rate/100.0); END IF;
 IF public.kq_dryer_journal_now()<journal.drying_end THEN RAISE EXCEPTION 'kq_cycle_drying'; END IF;
 projected:=journal.past_exposure+(journal.current_profile->>'spoilagePermille')::bigint*(1000000-journal.elapsed_ppm);
 RETURN round(p_gross*projected/100000000.0);
END $$;

DO $migration$
DECLARE body text; anchor text:=$a$lost*10<>round((remaining+lost)*(air->>'spoilagePermille')::int/100.0)$a$;
BEGIN
 body:=pg_get_functiondef('public.kq_freeze_dryer_airflow()'::regprocedure);
 IF length(body)-length(replace(body,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION 'kq_dryer_journal_validator_anchor'; END IF;
 EXECUTE replace(body,anchor,$b$lost*10<>public.kq_dryer_journal_expected_loss(NEW.user_id,NEW.id,
   remaining+lost,(air->>'spoilagePermille')::int)$b$);
END $migration$;

CREATE FUNCTION public.rpc_kq_dryer_journal_batch(p_user_id uuid,p_run_ids uuid[])
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(jsonb_agg(snapshot),'[]'::jsonb) FROM (
   SELECT id,public.rpc_kq_dryer_journal_preview(p_user_id,id) AS snapshot
   FROM (SELECT DISTINCT unnest(p_run_ids) AS id LIMIT 100) requested
 ) rows WHERE snapshot IS NOT NULL;
$$;

REVOKE ALL ON FUNCTION public.kq_dryer_journal_expected_loss(uuid,uuid,numeric,integer),
 public.rpc_kq_dryer_journal_batch(uuid,uuid[]) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_dryer_journal_batch(uuid,uuid[]) TO service_role;

REVOKE ALL ON FUNCTION public.kq_dryer_journal_now(),public.kq_dryer_fan_signature(jsonb),
 public.kq_dryer_with_changed_fans(jsonb,jsonb),public.kq_dryer_journal_register(),
 public.kq_dryer_journal_layout_change(),public.rpc_kq_dryer_journal_preview(uuid,uuid)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_dryer_journal_preview(uuid,uuid) TO service_role;
COMMIT;
