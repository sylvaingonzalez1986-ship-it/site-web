BEGIN;

-- These are service-only state transitions. Browser clients never supply a simulation.
CREATE FUNCTION public.kq_incident_simulation_valid(p_simulation jsonb,p_previous jsonb) RETURNS boolean
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT CASE WHEN jsonb_typeof(p_simulation)='object'
    AND p_simulation->'version'='1'::jsonb AND jsonb_typeof(p_simulation->'day')='number'
    AND jsonb_typeof(p_simulation->'incidents')='array'
    AND jsonb_typeof(p_simulation->'interventions')='array'
    AND jsonb_typeof(p_simulation->'lastGeneratedId')='number' THEN
   (p_simulation->>'day')::numeric BETWEEN COALESCE((p_previous->>'day')::numeric,1)
        AND floor(extract(epoch FROM statement_timestamp())/14400)
   AND trunc((p_simulation->>'day')::numeric)=(p_simulation->>'day')::numeric
   AND (p_simulation->>'lastGeneratedId')::numeric BETWEEN 0 AND 9007199254740991
   AND trunc((p_simulation->>'lastGeneratedId')::numeric)=(p_simulation->>'lastGeneratedId')::numeric
   AND jsonb_array_length(p_simulation->'incidents')<=1024
   AND jsonb_array_length(p_simulation->'interventions')<=4096
 ELSE false END
$$;
REVOKE ALL ON FUNCTION public.kq_incident_simulation_valid(jsonb,jsonb) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.rpc_kq_settle_incidents(p_user_id uuid,p_runs jsonb) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r public.kq_runs%ROWTYPE; entry jsonb; n integer:=0;
BEGIN
 IF p_user_id IS NULL OR jsonb_typeof(p_runs) IS DISTINCT FROM 'array'
 THEN RAISE EXCEPTION 'kq_incident_invalid_batch'; END IF;
 IF jsonb_array_length(p_runs)>52
    OR EXISTS(SELECT FROM jsonb_array_elements(p_runs) x WHERE jsonb_typeof(x) IS DISTINCT FROM 'object'
       OR NOT coalesce(x->>'id' ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$',false)
       OR jsonb_typeof(x->'updatedAt') IS DISTINCT FROM 'string' OR jsonb_typeof(x->'simulation') IS DISTINCT FROM 'object')
 THEN RAISE EXCEPTION 'kq_incident_invalid_batch'; END IF;
 IF (SELECT count(DISTINCT x->>'id') FROM jsonb_array_elements(p_runs) x) <> jsonb_array_length(p_runs)
 THEN RAISE EXCEPTION 'kq_incident_invalid_batch'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 -- All living v1 incident runs must participate so a concurrent sowing,
 -- intervention or harvest cannot leave part of the propagation graph stale.
 FOR r IN SELECT * FROM public.kq_runs WHERE user_id=p_user_id AND status='active' AND campaign_id IS NULL
       AND state->'incidentVersion'='1'::jsonb AND state->>'phase'<>'complete' AND (state->>'stageIndex')::integer<5
       ORDER BY id FOR UPDATE LOOP
   n:=n+1;
   SELECT x INTO entry FROM jsonb_array_elements(p_runs) x WHERE x->>'id'=r.id::text;
   IF NOT FOUND OR (entry->>'updatedAt')::timestamptz IS DISTINCT FROM r.updated_at THEN RETURN false; END IF;
   IF NOT public.kq_incident_simulation_valid(entry->'simulation',r.state->'incidentSimulation')
   THEN RAISE EXCEPTION 'kq_incident_invalid_simulation'; END IF;
 END LOOP;
 IF n<>jsonb_array_length(p_runs) THEN RETURN false; END IF;
 UPDATE public.kq_runs target SET state=jsonb_set(target.state,'{incidentSimulation}',x->'simulation',true),
   updated_at=greatest(clock_timestamp(),target.updated_at+interval '1 microsecond')
 FROM jsonb_array_elements(p_runs) x WHERE target.user_id=p_user_id AND target.id=(x->>'id')::uuid
     AND target.state->'incidentSimulation' IS DISTINCT FROM x->'simulation';
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.rpc_kq_settle_incidents(uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_settle_incidents(uuid,jsonb) TO service_role;

CREATE FUNCTION public.rpc_kq_record_incident_action(p_user_id uuid,p_run_id uuid,p_expected_updated_at timestamptz,p_simulation jsonb)
 RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r public.kq_runs%ROWTYPE;
BEGIN
 IF p_user_id IS NULL OR p_run_id IS NULL OR p_expected_updated_at IS NULL
 THEN RAISE EXCEPTION 'kq_incident_invalid_request'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 SELECT * INTO r FROM public.kq_runs WHERE id=p_run_id AND user_id=p_user_id AND status='active' AND campaign_id IS NULL
   AND state->'incidentVersion'='1'::jsonb AND state->>'phase'<>'complete' AND (state->>'stageIndex')::integer<5 FOR UPDATE;
 IF NOT FOUND OR r.updated_at IS DISTINCT FROM p_expected_updated_at THEN RETURN false; END IF;
 IF NOT public.kq_incident_simulation_valid(p_simulation,r.state->'incidentSimulation')
   OR (r.state->'incidentSimulation'->'day') IS DISTINCT FROM (p_simulation->'day')
 THEN RAISE EXCEPTION 'kq_incident_invalid_simulation'; END IF;
 UPDATE public.kq_runs SET state=jsonb_set(state,'{incidentSimulation}',p_simulation,true),
   updated_at=greatest(clock_timestamp(),r.updated_at+interval '1 microsecond')
 WHERE id=p_run_id AND state->'incidentSimulation' IS DISTINCT FROM p_simulation;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.rpc_kq_record_incident_action(uuid,uuid,timestamptz,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_record_incident_action(uuid,uuid,timestamptz,jsonb) TO service_role;

CREATE FUNCTION public.rpc_kq_apply_incident_care(p_user_id uuid,p_run_id uuid,p_product_code text,p_request_key uuid,
 p_expected_updated_at timestamptz,p_next_state jsonb,p_simulation jsonb,p_basic_price_cents integer DEFAULT NULL)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r public.kq_runs%ROWTYPE; result jsonb;
BEGIN
 IF p_user_id IS NULL OR p_run_id IS NULL THEN RAISE EXCEPTION 'kq_incident_invalid_request'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 -- Do not lock the run here: the existing stock RPC locks the wallet before the run.
 SELECT * INTO r FROM public.kq_runs WHERE id=p_run_id AND user_id=p_user_id;
 IF NOT FOUND OR r.campaign_id IS NOT NULL OR r.state->'incidentVersion' IS DISTINCT FROM '1'::jsonb
 THEN RAISE EXCEPTION 'kq_incident_run_unavailable'; END IF;
 result:=public.rpc_kq_apply_care(p_user_id,p_run_id,p_product_code,p_request_key,p_expected_updated_at,p_next_state,p_basic_price_cents);
 IF result->'replayed'='true'::jsonb THEN RETURN result; END IF;
 IF result IS NULL OR NOT public.kq_incident_simulation_valid(p_simulation,r.state->'incidentSimulation')
   OR (r.state->'incidentSimulation'->'day') IS DISTINCT FROM (p_simulation->'day')
 THEN RAISE EXCEPTION 'kq_incident_invalid_simulation'; END IF;
 -- The base RPC assigned one new revision and receipt. Preserve that revision.
 UPDATE public.kq_runs SET state=jsonb_set(state,'{incidentSimulation}',p_simulation,true)
 WHERE id=p_run_id AND user_id=p_user_id RETURNING * INTO STRICT r;
 RETURN jsonb_set(result,'{state}',r.state);
END $$;
REVOKE ALL ON FUNCTION public.rpc_kq_apply_incident_care(uuid,uuid,text,uuid,timestamptz,jsonb,jsonb,integer) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_apply_incident_care(uuid,uuid,text,uuid,timestamptz,jsonb,jsonb,integer) TO service_role;

-- v1 incident eligibility depends on feasibility, not the hidden diagnosis.
-- Keep the phase and treatment-compatibility predicates unchanged for historical runs.
DO $incident$
DECLARE body text:=replace(pg_get_functiondef('public.kq_work_inner_apply_care(uuid,uuid,text,uuid,timestamptz,jsonb,integer)'::regprocedure),chr(13),'');
 old_pbi text:=$old$IF cardinality(pests)>0 AND (step>=4 OR NOT EXISTS(SELECT FROM jsonb_array_elements(care->'problems') p WHERE p->>'code'=ANY(pests))
     OR (p_product_code='CARE-PHYTOSEIULUS' AND care->'problems' @> '[{"code":"HEAT"}]'::JSONB))$old$;
 new_pbi text:=$new$IF cardinality(pests)>0 AND run.state->'incidentVersion' IS DISTINCT FROM '1'::jsonb AND
     (step>=4 OR NOT EXISTS(SELECT FROM jsonb_array_elements(care->'problems') p WHERE p->>'code'=ANY(pests))
     OR (p_product_code='CARE-PHYTOSEIULUS' AND care->'problems' @> '[{"code":"HEAT"}]'::JSONB))$new$;
 old_salt text:=$old$IF p_product_code IN ('CARE-IRON','CARE-ORGANIC-FEED') AND care->'problems' @> '[{"code":"SALTS"}]'::jsonb$old$;
BEGIN
 IF strpos(body,old_pbi)=0 OR strpos(body,old_salt)=0 THEN RAISE EXCEPTION 'kq_incident_care_definition_changed'; END IF;
 body:=replace(body,old_pbi,new_pbi);
 EXECUTE replace(body,old_salt,'IF run.state->''incidentVersion'' IS DISTINCT FROM ''1''::jsonb AND '||substr(old_salt,4));
END
$incident$;

-- The single-zone harvest RPC inserts the flower after updating the run.
-- Record the same fictional terpene report as the TypeScript final forecast,
-- from the saved final care score, without changing historical flowers or lots.
CREATE FUNCTION public.kq_record_incident_flower_terpenes() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE run_state jsonb; profile jsonb; score integer; potential numeric;
BEGIN
 SELECT state INTO run_state FROM public.kq_runs WHERE id=NEW.run_id AND user_id=NEW.owner_id
   AND status='completed' AND campaign_id IS NULL AND state->'incidentVersion'='1'::jsonb;
 IF NOT FOUND THEN RETURN NEW; END IF;
 profile:=run_state->'cultivationProfile';
 IF jsonb_typeof(profile->'terpenePotentialPercent') IS DISTINCT FROM 'number'
    OR jsonb_typeof(profile->'terpeneNotes') IS DISTINCT FROM 'array'
    OR jsonb_typeof(run_state->'care'->'terpenes') IS DISTINCT FROM 'number'
 THEN RAISE EXCEPTION 'kq_incident_harvest_terpenes'; END IF;
 potential:=(profile->>'terpenePotentialPercent')::numeric;
 score:=round(least(99,greatest(35,(run_state->'care'->>'terpenes')::numeric)));
 NEW.cultivation_profile:=profile;
 NEW.terpene_report:=jsonb_build_object('potentialPercent',potential,'totalPercent',round(potential*score/99,4),
   'score',score,'notes',profile->'terpeneNotes','simulated',true);
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.kq_record_incident_flower_terpenes() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER kq_record_incident_flower_terpenes BEFORE INSERT ON public.kq_flowers
 FOR EACH ROW EXECUTE FUNCTION public.kq_record_incident_flower_terpenes();

COMMIT;
