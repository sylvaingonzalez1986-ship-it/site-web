BEGIN;
SET LOCAL lock_timeout='5s';

-- One private, immutable observation per opted-in run. This table is not
-- consulted by old seasons and does not apply or reduce pressure itself.
CREATE TABLE public.kq_basil_arrival_evidence(
 run_id uuid PRIMARY KEY REFERENCES public.kq_runs(id) ON DELETE CASCADE,
 day integer NOT NULL CHECK(day>0),
 at_time timestamptz NOT NULL,
 eligible boolean NOT NULL,
 basil_id uuid,
 CHECK(eligible=(basil_id IS NOT NULL))
);
ALTER TABLE public.kq_basil_arrival_evidence ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_basil_arrival_evidence FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.kq_basil_capture_arrival(r public.kq_runs,b public.kq_living_beds,p_through timestamptz)
RETURNS void LANGUAGE plpgsql SET search_path='' AS $$
DECLARE
 plan jsonb:=r.state#>'{incidentSimulation,basilArrival}'; scheduled timestamptz;
 appearance int; crop_day int; specimen uuid; history public.kq_bed_habitat_history;
 projected jsonb; surface_water int;
BEGIN
 IF plan IS NULL OR r.status<>'active' OR r.campaign_id IS NOT NULL OR r.warehouse_zone_id IS NULL THEN RETURN; END IF;
 scheduled:=(plan->>'at')::timestamptz;
 IF p_through IS NULL OR scheduled IS NULL OR NOT isfinite(scheduled) OR scheduled>p_through OR scheduled<=r.started_at THEN RETURN; END IF;
 appearance:=(plan->>'day')::int;
 crop_day:=(r.state#>>'{incidentSimulation,day}')::int;
 IF appearance IS NULL OR appearance<=crop_day OR EXISTS(SELECT FROM public.kq_basil_arrival_evidence WHERE run_id=r.id) THEN RETURN; END IF;
 IF b.user_id=r.user_id AND b.zone_id=r.warehouse_zone_id AND b.active_run=r.id
  AND b.companion_state IS NOT NULL AND (b.companion_state->>'at')::timestamptz<=scheduled
  AND coalesce(r.warehouse_water_at,r.started_at)<=scheduled THEN
  SELECT * INTO history FROM public.kq_bed_habitat_history WHERE run_id=r.id AND user_id=r.user_id AND zone_id=b.zone_id;
  IF FOUND AND history.closed_at IS NULL AND public.kq_game_elapsed_deadline(history.since,history.slot*21600::numeric,public.rpc_kq_game_clock_cutover())<=scheduled THEN
   projected:=public.kq_bed_companion_project(b.companion_state,scheduled,b);
   history:=public.kq_bed_habitat_project(history,r,coalesce((b.mix#>>'{profile,air}')::int,50),scheduled);
   surface_water:=coalesce((history.pockets#>>'{water,0}')::int,history.water_last);
   -- A fully identified, already established plant in the affected zone.
   -- The saved row provides the evidence; it is not the insect calculation.
   SELECT (p->>'id')::uuid INTO specimen FROM jsonb_array_elements(projected->'plants') p
    WHERE p->>'species'='basil' AND p->>'stage' IN ('growing','flowering')
     AND (p->>'biomass')::int>=30 AND (p->>'plantedAt')::timestamptz<scheduled
     AND CASE WHEN p->>'container'='pot' THEN (p->>'water')::int BETWEEN 38 AND 88
      ELSE surface_water BETWEEN 38 AND 88 AND history.air_last>=30 END
    ORDER BY p->>'id' LIMIT 1;
  END IF;
 END IF;
 INSERT INTO public.kq_basil_arrival_evidence VALUES(r.id,appearance,scheduled,specimen IS NOT NULL,specimen)
 ON CONFLICT(run_id) DO NOTHING;
END $$;

CREATE FUNCTION public.kq_basil_arrival_before_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r public.kq_runs; b public.kq_living_beds; horizon timestamptz;
BEGIN
 IF TG_TABLE_NAME='kq_runs' THEN
  r:=OLD;
  IF r.state#>'{incidentSimulation,basilArrival}' IS NULL THEN RETURN NEW; END IF;
  IF (OLD.warehouse_water_at,OLD.warehouse_water_percent,OLD.status) IS NOT DISTINCT FROM
    (NEW.warehouse_water_at,NEW.warehouse_water_percent,NEW.status) THEN RETURN NEW; END IF;
  horizon:=CASE WHEN OLD.status IS DISTINCT FROM NEW.status THEN clock_timestamp()
   ELSE coalesce(NEW.warehouse_water_at,clock_timestamp()) END;
  SELECT * INTO b FROM public.kq_living_beds WHERE user_id=r.user_id AND zone_id=r.warehouse_zone_id;
 ELSIF TG_TABLE_NAME='kq_living_beds' THEN
  IF OLD.active_run IS NULL OR pg_trigger_depth()>1 THEN RETURN NEW; END IF;
  IF (OLD.companion_state,OLD.active_run,OLD.mix,OLD.covered,OLD.mulch_code,OLD.mulch_since,OLD.mulch_until) IS NOT DISTINCT FROM
     (NEW.companion_state,NEW.active_run,NEW.mix,NEW.covered,NEW.mulch_code,NEW.mulch_since,NEW.mulch_until) THEN RETURN NEW; END IF;
  b:=OLD;
  SELECT * INTO r FROM public.kq_runs WHERE id=b.active_run AND user_id=b.user_id;
  horizon:=clock_timestamp();
 ELSE
  IF OLD.closed_at IS NOT NULL OR NEW.slot<=OLD.slot THEN RETURN NEW; END IF;
  SELECT * INTO r FROM public.kq_runs WHERE id=OLD.run_id AND user_id=OLD.user_id;
  IF r.state#>'{incidentSimulation,basilArrival}' IS NULL THEN RETURN NEW; END IF;
  horizon:=public.kq_game_elapsed_deadline(OLD.since,NEW.slot*21600::numeric,public.rpc_kq_game_clock_cutover());
  SELECT * INTO b FROM public.kq_living_beds WHERE user_id=OLD.user_id AND zone_id=OLD.zone_id;
 END IF;
 IF r.id IS NOT NULL THEN PERFORM public.kq_basil_capture_arrival(r,b,horizon); END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER a0_kq_basil_before_companion BEFORE UPDATE ON public.kq_living_beds
 FOR EACH ROW EXECUTE FUNCTION public.kq_basil_arrival_before_change();
CREATE TRIGGER a0_kq_basil_before_crop BEFORE UPDATE OF warehouse_water_at,warehouse_water_percent,status ON public.kq_runs
 FOR EACH ROW EXECUTE FUNCTION public.kq_basil_arrival_before_change();
CREATE TRIGGER a0_kq_basil_before_habitat BEFORE UPDATE OF slot ON public.kq_bed_habitat_history
 FOR EACH ROW EXECUTE FUNCTION public.kq_basil_arrival_before_change();

CREATE FUNCTION public.rpc_kq_basil_arrival_evidence(p_user_id uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r public.kq_runs; b public.kq_living_beds;
BEGIN
 IF p_user_id IS NULL THEN RETURN '[]'::jsonb; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 FOR r IN SELECT * FROM public.kq_runs WHERE user_id=p_user_id AND status='active'
  AND campaign_id IS NULL AND state#>'{incidentSimulation,basilArrival}' IS NOT NULL ORDER BY id LOOP
   SELECT * INTO b FROM public.kq_living_beds WHERE user_id=p_user_id AND zone_id=r.warehouse_zone_id;
   PERFORM public.kq_basil_capture_arrival(r,b,statement_timestamp());
 END LOOP;
 RETURN COALESCE((SELECT jsonb_agg(jsonb_build_object('runId',e.run_id,'day',e.day,'eligible',e.eligible))
  FROM public.kq_basil_arrival_evidence e JOIN public.kq_runs k ON k.id=e.run_id
  WHERE k.user_id=p_user_id AND k.status='active'),'[]');
END $$;

DO $patch$
DECLARE definition text; token text:=$a$AND jsonb_array_length(p_simulation->'incidents')<=1024$a$;
BEGIN
 definition:=replace(pg_get_functiondef('public.kq_incident_simulation_valid(jsonb,jsonb)'::regprocedure),E'\r\n',E'\n');
 IF length(definition)-length(replace(definition,token,''))<>length(token) THEN
  RAISE EXCEPTION 'kq_basil_incident_validator_drift';
 END IF;
 EXECUTE replace(definition,token,token||$a$
 AND ((p_simulation->'basilArrival')-'blocked') IS NOT DISTINCT FROM ((p_previous->'basilArrival')-'blocked')
 AND ((p_previous#>>'{basilArrival,blocked}') IS DISTINCT FROM 'true' OR p_simulation#>>'{basilArrival,blocked}'='true')
 AND NOT EXISTS(SELECT FROM jsonb_array_elements(p_previous->'incidents') old
  JOIN jsonb_array_elements(p_simulation->'incidents') n ON old->>'id'=n->>'id'
  WHERE old->'pestSpecies' IS DISTINCT FROM n->'pestSpecies')$a$);
END $patch$;

ALTER FUNCTION public.rpc_kq_settle_incidents(uuid,jsonb) RENAME TO kq_settle_incidents_before_basil;
CREATE FUNCTION public.rpc_kq_settle_incidents(p_user_id uuid,p_runs jsonb) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE entry jsonb; prev jsonb; proposal jsonb; old_plan jsonb; next_plan jsonb;
 new_blocked text[]:=ARRAY[]::text[]; r record; receipt jsonb;
BEGIN
 IF p_user_id IS NULL OR jsonb_typeof(p_runs) IS DISTINCT FROM 'array' OR jsonb_array_length(p_runs)>52
  THEN RAISE EXCEPTION 'kq_incident_invalid_batch'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 FOR entry IN SELECT value FROM jsonb_array_elements(p_runs) LOOP
  SELECT state->'incidentSimulation' INTO prev FROM public.kq_runs WHERE user_id=p_user_id AND id::text=entry->>'id';
  IF NOT FOUND THEN RETURN false; END IF;
  proposal:=entry->'simulation';
  old_plan:=prev->'basilArrival'; next_plan:=proposal->'basilArrival';
  IF (old_plan-'blocked') IS DISTINCT FROM (next_plan-'blocked')
   OR (old_plan->>'blocked'='true' AND next_plan->>'blocked' IS DISTINCT FROM 'true')
   OR EXISTS(SELECT FROM jsonb_array_elements(proposal->'incidents') i WHERE i ? 'pestSpecies'
     AND (i->>'cause' IS DISTINCT FROM 'APHIDS' OR i->>'pestSpecies' IS DISTINCT FROM 'myzus-persicae'))
   OR EXISTS(SELECT FROM jsonb_array_elements(prev->'incidents') old JOIN jsonb_array_elements(proposal->'incidents') n
     ON old->>'id'=n->>'id' WHERE old->'pestSpecies' IS DISTINCT FROM n->'pestSpecies')
  THEN RAISE EXCEPTION 'kq_incident_invalid_simulation'; END IF;
  IF next_plan->>'blocked'='true' AND (old_plan->>'blocked') IS DISTINCT FROM 'true' THEN
   IF NOT EXISTS(SELECT FROM public.kq_basil_arrival_evidence e WHERE e.run_id::text=entry->>'id'
     AND e.eligible AND e.day=(next_plan->>'day')::int AND e.at_time=(next_plan->>'at')::timestamptz)
    THEN RETURN false; END IF;
   IF EXISTS(SELECT FROM jsonb_array_elements(proposal->'incidents') i
     WHERE i->>'id'=(entry->>'id')||'-'||(next_plan->>'day'))
    THEN RAISE EXCEPTION 'kq_incident_invalid_simulation'; END IF;
   new_blocked:=array_append(new_blocked,entry->>'id');
  END IF;
 END LOOP;
 IF public.kq_settle_incidents_before_basil(p_user_id,p_runs) IS DISTINCT FROM true THEN RETURN false; END IF;
 FOR r IN SELECT rr.warehouse_zone_id zone,e.at_time FROM public.kq_runs rr
  JOIN public.kq_basil_arrival_evidence e ON e.run_id=rr.id WHERE rr.user_id=p_user_id AND rr.id::text=ANY(new_blocked) LOOP
   -- Do not attach current habitat values or invent a sighting at an earlier time.
   receipt:=jsonb_build_object('kind','basil-arrival-blocked','at',r.at_time);
   INSERT INTO public.kq_bed_timeline AS t(user_id,zone_id,events) VALUES(p_user_id,r.zone,jsonb_build_array(receipt))
   ON CONFLICT(user_id,zone_id) DO UPDATE SET events=public.kq_bed_log_push(t.events,receipt);
 END LOOP;
 RETURN true;
END $$;

REVOKE ALL ON FUNCTION public.kq_basil_capture_arrival(public.kq_runs,public.kq_living_beds,timestamptz),
 public.kq_basil_arrival_before_change(),public.rpc_kq_basil_arrival_evidence(uuid),
 public.kq_settle_incidents_before_basil(uuid,jsonb),public.rpc_kq_settle_incidents(uuid,jsonb)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_basil_arrival_evidence(uuid),public.rpc_kq_settle_incidents(uuid,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
