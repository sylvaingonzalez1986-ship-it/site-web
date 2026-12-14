BEGIN;
SET LOCAL lock_timeout='5s';

CREATE TABLE public.kq_postharvest_repairs(
 user_id uuid NOT NULL,
 asset_id uuid NOT NULL,
 repaired_at timestamptz NOT NULL CHECK(isfinite(repaired_at)),
 request_key uuid NOT NULL,
 PRIMARY KEY(user_id,request_key),
 UNIQUE(user_id,asset_id,repaired_at),
 FOREIGN KEY(user_id,asset_id) REFERENCES public.kq_postharvest_assets(user_id,id) ON DELETE CASCADE
);
ALTER TABLE public.kq_postharvest_repairs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_postharvest_repairs FROM PUBLIC,anon,authenticated,service_role;

-- The meter resets only at a recorded repair, never on a layout edit. Count
-- occupied time once across concurrent batches and stop at the exact limit.
CREATE FUNCTION public.kq_postharvest_life(who uuid,asset uuid,tick timestamptz)
RETURNS TABLE(seconds_used numeric,limit_seconds integer,failed_at timestamptz)
LANGUAGE plpgsql STABLE STRICT SET search_path='' AS $$
DECLARE model text; origin timestamptz; span tstzrange; elapsed numeric;
 cutover timestamptz:=public.rpc_kq_game_clock_cutover();
BEGIN
 SELECT a.code INTO model FROM public.kq_postharvest_assets a WHERE a.user_id=who AND a.id=asset;
 IF NOT FOUND THEN RETURN; END IF;
 SELECT max(r.repaired_at) INTO origin FROM public.kq_postharvest_repairs r
 WHERE r.user_id=who AND r.asset_id=asset AND r.repaired_at<=tick;
 limit_seconds:=CASE WHEN origin IS NULL THEN 10512000 ELSE 2628000 END;
 seconds_used:=0;
 FOR span IN
  WITH windows AS (
   SELECT greatest(s.started_at,origin) AS lo,least(s.ended_at,tick) AS hi
    FROM public.kq_postharvest_service_windows s
    WHERE s.user_id=who AND s.fixture_key='asset:'||asset::text AND s.code=model
     AND greatest(s.started_at,origin)<least(s.ended_at,tick)
  ), actual AS (
   SELECT tstzrange(lo,hi,'[)') AS service FROM windows WHERE public.kq_dryer_appliance(model) IS NULL
   UNION ALL
   SELECT tstzrange(greatest(w.lo,d.starts_at),least(w.hi,d.ends_at),'[)')
   FROM windows w JOIN public.kq_postharvest_drying_windows d
    ON d.user_id=who AND d.starts_at<w.hi AND w.lo<d.ends_at
   WHERE public.kq_dryer_appliance(model) IS NOT NULL
    AND EXISTS(SELECT FROM jsonb_each_text(d.fixtures) f WHERE f.value=model)
  )
  SELECT unnest(range_agg(service)) FROM actual ORDER BY 1
 LOOP
  elapsed:=public.kq_game_elapsed_seconds(lower(span),upper(span),cutover);
  IF seconds_used+elapsed>=limit_seconds THEN
   failed_at:=least(upper(span),public.kq_game_elapsed_deadline(lower(span),limit_seconds-seconds_used,cutover));
   seconds_used:=limit_seconds;
   EXIT;
  END IF;
  seconds_used:=seconds_used+elapsed;
 END LOOP;
 seconds_used:=floor(seconds_used);
 RETURN NEXT;
END $$;
REVOKE ALL ON FUNCTION public.kq_postharvest_life(uuid,uuid,timestamptz) FROM PUBLIC,anon,authenticated,service_role;

-- Compatibility summary for existing clients. The projection below always
-- removes the physical slot, not every item sharing a catalogue code.
CREATE FUNCTION public.kq_dryer_outages(who uuid,plan jsonb,tick timestamptz)
RETURNS TABLE(slot_id text,model text,stopped timestamptz)
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT z->>'id',a.code,l.failed_at
 FROM jsonb_array_elements(coalesce(plan->'serviceZones','[]'::jsonb)) z
 JOIN public.kq_postharvest_assets a ON a.user_id=who AND a.bound_slot='dry:'||(z->>'id') AND a.code=z->>'deviceCode'
 CROSS JOIN LATERAL public.kq_postharvest_life(who,a.id,tick) l
 WHERE z->>'kind'='drying' AND l.failed_at IS NOT NULL
 AND EXISTS(SELECT FROM public.kq_room_life_preview_accounts WHERE user_id=who)
$$;
CREATE OR REPLACE FUNCTION public.kq_dryer_failed_codes(who uuid,plan jsonb,tick timestamptz)
RETURNS text[] LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT coalesce(array_agg(DISTINCT model ORDER BY model),'{}'::text[])
 FROM public.kq_dryer_outages(who,plan,tick)
$$;

CREATE OR REPLACE FUNCTION public.kq_dryer_operational_layout(who uuid,plan jsonb,tick timestamptz)
RETURNS jsonb LANGUAGE sql STABLE SET search_path='' AS $$
 WITH failures AS MATERIALIZED (SELECT * FROM public.kq_dryer_outages(who,plan,tick))
 SELECT CASE WHEN NOT EXISTS(SELECT FROM failures) THEN plan
 ELSE jsonb_set(plan,'{serviceZones}',(SELECT coalesce(jsonb_agg(z ORDER BY n),'[]'::jsonb)
  FROM jsonb_array_elements(plan->'serviceZones') WITH ORDINALITY rooms(z,n)
  WHERE NOT EXISTS(SELECT FROM failures WHERE z->>'kind'='drying' AND slot_id=z->>'id' AND model=z->>'deviceCode'))) END
$$;

-- New, metered manual batches only. The paid recipe (support, cost and
-- deadline) is immutable. The existing journal drives the actual dried loss.
-- A request for air may also start while its machine awaits repair.
DO $$
DECLARE def text; anchor text;
BEGIN
 def:=pg_get_functiondef('public.kq_postharvest_service_drying_edge()'::regprocedure);
 anchor:=$a$AND climate->'appliances' ? (z->>'deviceCode')
    AND climate->(a->>'control')='true'::jsonb$a$;
 IF length(def)-length(replace(def,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'dryer demand anchor changed'; END IF;
 EXECUTE replace(def,anchor,$b$AND (public.kq_postharvest_active_config(plan)->>('dry:'||(z->>'id')))=z->>'deviceCode'$b$);
 -- The old fan-only transition still handles historical and unmetered runs.
 def:=pg_get_functiondef('public.kq_dryer_journal_layout_change()'::regprocedure);
 anchor:='ORDER BY a.run_id FOR UPDATE OF a';
 IF length(def)-length(replace(def,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'dryer journal anchor changed'; END IF;
 EXECUTE replace(def,anchor,'AND NOT EXISTS(SELECT FROM public.kq_postharvest_drying_windows d
   WHERE d.user_id=a.user_id AND d.run_id=a.run_id) '||anchor);
END $$;

CREATE FUNCTION public.kq_dryer_service_ppm(begins timestamptz,ends timestamptz,tick timestamptz)
RETURNS int LANGUAGE sql STABLE STRICT SET search_path='' AS $$
 SELECT floor(1000000*public.kq_game_elapsed_seconds(begins,least(ends,tick),cutover)
    /public.kq_game_elapsed_seconds(begins,ends,cutover))::int
 FROM public.rpc_kq_game_clock_cutover() cutover
$$;

-- Fold missing failures at their real edge, not at page-open time. A
-- physical move or repair checkpoints the old interval BEFORE rebinding a
-- meter, then changes the slope AFTER the operation. Reading never writes.
CREATE FUNCTION public.kq_dryer_service_roll(j public.kq_dryer_air_journal,plan jsonb,cycle jsonb,
 tick timestamptz,apply_layout boolean)
RETURNS public.kq_dryer_air_journal LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE edge timestamptz; t timestamptz:=least(j.drying_end,tick); pos int;
 slot_plan jsonb; enabled jsonb; active jsonb; projection jsonb; requested jsonb;
BEGIN
 IF j.elapsed_ppm=1000000 OR (t<j.changed_at AND j.elapsed_ppm>0) THEN RETURN j; END IF;
 SELECT d.fixtures INTO requested FROM public.kq_postharvest_drying_windows d WHERE d.user_id=j.user_id AND d.run_id=j.run_id;
 IF NOT FOUND THEN RETURN j; END IF;
 FOR edge IN
   SELECT stopped FROM public.kq_dryer_outages(j.user_id,plan,t) WHERE stopped>=j.changed_at AND stopped<j.drying_end
   UNION SELECT t WHERE apply_layout AND t<j.drying_end ORDER BY 1
 LOOP
  -- Lock original batch supports and load. A moved or stopped appliance
  -- cannot help; activating an unrelated, unmetered model grants no bonus.
  enabled:=public.kq_dryer_operational_layout(j.user_id,plan,edge);
  SELECT enabled||jsonb_build_object('serviceZones',coalesce(jsonb_agg(z),'[]'::jsonb))
  INTO slot_plan FROM (
   SELECT z FROM jsonb_array_elements(j.initial_layout->'serviceZones') z WHERE public.kq_dryer_appliance(z->>'deviceCode') IS NULL
   UNION ALL
   SELECT z FROM jsonb_array_elements(coalesce(enabled->'serviceZones','[]'::jsonb)) z
   WHERE z->>'kind'='drying' AND public.kq_dryer_appliance(z->>'deviceCode') IS NOT NULL
    AND EXISTS(SELECT FROM jsonb_each_text(requested) f WHERE f.value=z->>'deviceCode')
  ) allowed;
  active:=public.kq_drying_room_projection(slot_plan,(cycle#>>'{dryingClimate,load,estimatedDryGrams}')::int,
   (cycle#>>'{dryingClimate,load,capacityGrams}')::int,(cycle#>>'{dryingClimate,load,roomM3}')::int);
  projection:=public.kq_dryer_spatial_projection(slot_plan,cycle#>>'{dryingMethod,code}',active);
  IF projection IS NULL OR projection=j.current_profile THEN CONTINUE; END IF;
  pos:=greatest(j.elapsed_ppm,public.kq_dryer_service_ppm(j.drying_start,j.drying_end,edge));
  j.past_exposure:=j.past_exposure+(j.current_profile->>'spoilagePermille')::bigint*(pos-j.elapsed_ppm);
  j.elapsed_ppm:=pos;
  j.changed_at:=greatest(j.drying_start,edge);
  j.current_profile:=projection;
  j.changes:=j.changes+1;
 END LOOP;
 RETURN j;
END $$;

CREATE FUNCTION public.kq_dryer_service_checkpoint() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE batch record; j public.kq_dryer_air_journal; tick timestamptz; plan jsonb;
BEGIN
 IF TG_TABLE_NAME='kq_postharvest_assets' THEN
  -- Same-model swap: the configuration JSON did not change.
  IF OLD.bound_slot NOT LIKE 'dry:%' THEN RETURN NEW; END IF;
  tick:=NEW.parked_at;
  SELECT w.state INTO plan FROM public.kq_warehouse_layouts w WHERE w.user_id=NEW.user_id;
 ELSIF TG_TABLE_NAME='kq_postharvest_repairs' THEN
  IF NOT EXISTS(SELECT FROM public.kq_postharvest_assets a WHERE a.user_id=NEW.user_id
      AND a.id=NEW.asset_id AND a.bound_slot LIKE 'dry:%') THEN RETURN NEW; END IF;
  tick:=NEW.repaired_at;
  SELECT w.state INTO plan FROM public.kq_warehouse_layouts w WHERE w.user_id=NEW.user_id;
 ELSE
  IF OLD.state->'dryingClimate' IS NOT DISTINCT FROM NEW.state->'dryingClimate'
   AND OLD.state->'serviceZones' IS NOT DISTINCT FROM NEW.state->'serviceZones' THEN RETURN NEW; END IF;
  tick:=public.kq_room_life_now();
  plan:=CASE WHEN TG_WHEN='BEFORE' THEN OLD.state ELSE NEW.state END;
 END IF;
 FOR batch IN
  SELECT a AS journal,r.state->'cultureCycle' AS cycle FROM public.kq_dryer_air_journal a
  JOIN public.kq_runs r ON r.id=a.run_id AND r.user_id=a.user_id
  JOIN public.kq_postharvest_drying_windows d ON d.run_id=a.run_id AND d.user_id=a.user_id
  WHERE a.user_id=NEW.user_id AND a.elapsed_ppm<1000000 AND r.status='active'
   AND r.state->>'stageIndex'='5' AND r.state->>'phase' IS DISTINCT FROM 'complete'
  ORDER BY a.run_id FOR UPDATE OF a
 LOOP
  j:=public.kq_dryer_service_roll(batch.journal,plan,batch.cycle,tick,TG_WHEN='AFTER');
  IF tick>=j.drying_end THEN
   j.past_exposure:=j.past_exposure+(j.current_profile->>'spoilagePermille')::bigint*(1000000-j.elapsed_ppm);
   j.elapsed_ppm:=1000000;
  END IF;
  IF j IS DISTINCT FROM batch.journal THEN
   UPDATE public.kq_dryer_air_journal SET current_profile=j.current_profile,changed_at=j.changed_at,
    past_exposure=j.past_exposure,elapsed_ppm=j.elapsed_ppm,changes=j.changes WHERE run_id=j.run_id;
  END IF;
 END LOOP;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_dryer_before_service_move BEFORE UPDATE OF state ON public.kq_warehouse_layouts
 FOR EACH ROW EXECUTE FUNCTION public.kq_dryer_service_checkpoint();
-- Sort AFTER kq_postharvest_service_layout_edge, when bindings are final.
CREATE TRIGGER kq_z_dryer_after_service_move AFTER UPDATE OF state ON public.kq_warehouse_layouts
 FOR EACH ROW EXECUTE FUNCTION public.kq_dryer_service_checkpoint();
CREATE TRIGGER kq_dryer_before_service_repair BEFORE INSERT ON public.kq_postharvest_repairs
 FOR EACH ROW EXECUTE FUNCTION public.kq_dryer_service_checkpoint();
CREATE TRIGGER kq_dryer_after_service_repair AFTER INSERT ON public.kq_postharvest_repairs
 FOR EACH ROW EXECUTE FUNCTION public.kq_dryer_service_checkpoint();

-- Keep the existing RPC shape and fallback for unmetered journals.
ALTER FUNCTION public.rpc_kq_dryer_journal_preview(uuid,uuid) RENAME TO kq_dryer_unmetered_preview;
REVOKE ALL ON FUNCTION public.kq_dryer_unmetered_preview(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.rpc_kq_dryer_journal_preview(p_user_id uuid,p_run_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE j public.kq_dryer_air_journal; tick timestamptz:=public.kq_room_life_now(); grams numeric; found_batch record;
 pos int; incurred bigint; projected bigint;
BEGIN
 SELECT public.kq_dryer_service_roll(a,w.state,r.state->'cultureCycle',tick,false) AS latest,
   (r.state#>>'{cultureCycle,dryingMethod,reservedGrams}')::numeric AS gross INTO found_batch
 FROM public.kq_dryer_air_journal a
 JOIN public.kq_runs r ON r.id=a.run_id AND r.user_id=a.user_id
 JOIN public.kq_postharvest_drying_windows d ON d.user_id=a.user_id AND d.run_id=a.run_id
 LEFT JOIN public.kq_warehouse_layouts w ON w.user_id=a.user_id
 WHERE a.user_id=p_user_id AND a.run_id=p_run_id;
 IF NOT FOUND THEN RETURN public.kq_dryer_unmetered_preview(p_user_id,p_run_id); END IF;
 j:=found_batch.latest;
 grams:=found_batch.gross;
 pos:=greatest(j.elapsed_ppm,public.kq_dryer_service_ppm(j.drying_start,j.drying_end,tick));
 incurred:=j.past_exposure+(j.current_profile->>'spoilagePermille')::bigint*(pos-j.elapsed_ppm);
 projected:=j.past_exposure+(j.current_profile->>'spoilagePermille')::bigint*(1000000-j.elapsed_ppm);
 RETURN jsonb_build_object('runId',j.run_id,'elapsedPpm',pos,'throughAt',j.changed_at,'changes',j.changes,
  'profile',j.current_profile,'incurredExposure',incurred,'projectedExposure',projected,
  'incurredLostGrams',round(grams*incurred/1000000000,1),'projectedLostGrams',round(grams*projected/1000000000,1));
END $$;

CREATE OR REPLACE FUNCTION public.kq_dryer_journal_expected_loss(p_owner uuid,p_run uuid,p_gross numeric,p_frozen_rate integer)
RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE j public.kq_dryer_air_journal; tick timestamptz; projected bigint; snapshot jsonb;
BEGIN
 SELECT * INTO j FROM public.kq_dryer_air_journal WHERE run_id=p_run AND user_id=p_owner FOR UPDATE;
 IF NOT FOUND THEN RETURN round(p_gross*p_frozen_rate/100.0); END IF;
 IF EXISTS(SELECT FROM public.kq_postharvest_drying_windows WHERE run_id=p_run AND user_id=p_owner) THEN
  tick:=public.kq_room_life_now();
  IF tick<j.drying_end THEN RAISE EXCEPTION 'kq_cycle_drying'; END IF;
  snapshot:=public.rpc_kq_dryer_journal_preview(p_owner,p_run);
  projected:=(snapshot->>'projectedExposure')::bigint;
  IF projected IS NULL THEN RAISE EXCEPTION 'kq_dryer_spoilage_invalid'; END IF;
  -- Persist the final exposure exactly once. A later repair or sale cannot
  -- erase losses already accepted by the transfer guard.
  UPDATE public.kq_dryer_air_journal SET elapsed_ppm=1000000,past_exposure=projected,
   current_profile=snapshot->'profile',changed_at=(snapshot->>'throughAt')::timestamptz,
   changes=(snapshot->>'changes')::int WHERE run_id=p_run AND user_id=p_owner AND elapsed_ppm<1000000;
 ELSE
  IF public.kq_dryer_journal_now()<j.drying_end THEN RAISE EXCEPTION 'kq_cycle_drying'; END IF;
  projected:=j.past_exposure+(j.current_profile->>'spoilagePermille')::bigint*(1000000-j.elapsed_ppm);
 END IF;
 RETURN round(p_gross*projected/100000000.0);
END $$;

REVOKE ALL ON FUNCTION public.kq_dryer_outages(uuid,jsonb,timestamptz),
 public.kq_dryer_service_ppm(timestamptz,timestamptz,timestamptz),
 public.kq_dryer_service_roll(public.kq_dryer_air_journal,jsonb,jsonb,timestamptz,boolean),
 public.kq_dryer_service_checkpoint(),public.rpc_kq_dryer_journal_preview(uuid,uuid)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_dryer_journal_preview(uuid,uuid) TO service_role;
COMMIT;
