BEGIN;

-- Validation only: do not rewrite or attempt to repair existing runs.
-- Keep the cutover-based upper bound and the shared receipt namespace.
CREATE OR REPLACE FUNCTION public.kq_incident_simulation_valid(p_simulation jsonb,p_previous jsonb) RETURNS boolean
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT CASE WHEN jsonb_typeof(p_simulation)='object'
    AND p_simulation->'version'='1'::jsonb AND jsonb_typeof(p_simulation->'day')='number'
    AND jsonb_typeof(p_simulation->'incidents')='array'
    AND jsonb_typeof(p_simulation->'interventions')='array'
    AND (NOT (p_simulation ? 'unfocusedInterventions') OR jsonb_typeof(p_simulation->'unfocusedInterventions')='array')
    AND jsonb_typeof(p_simulation->'lastGeneratedId')='number' THEN
   (p_simulation->>'day')::numeric BETWEEN COALESCE((p_previous->>'day')::numeric,1)
        AND 1 + floor((extract(epoch FROM statement_timestamp()) + 2 * greatest(0,
              extract(epoch FROM statement_timestamp()-public.rpc_kq_incident_clock_cutover()))) / 14400)
   AND trunc((p_simulation->>'day')::numeric)=(p_simulation->>'day')::numeric
   AND (p_simulation->>'lastGeneratedId')::numeric BETWEEN greatest(0,(p_previous->>'lastGeneratedId')::numeric) AND 9007199254740991
   AND trunc((p_simulation->>'lastGeneratedId')::numeric)=(p_simulation->>'lastGeneratedId')::numeric
   AND jsonb_array_length(p_simulation->'incidents')<=1024
   AND jsonb_array_length(p_simulation->'interventions')
       + COALESCE(jsonb_array_length(p_simulation->'unfocusedInterventions'),0)<=4096
   AND NOT EXISTS (
     SELECT 1 FROM jsonb_array_elements(p_simulation->'incidents') AS i
     GROUP BY i->>'id'
     HAVING count(*) > 1 OR NOT bool_and(
       jsonb_typeof(i->'id') IS NOT DISTINCT FROM 'string' AND length(i->>'id') BETWEEN 1 AND 160
       AND i->'lastDay' IS NOT DISTINCT FROM p_simulation->'day'
       AND CASE WHEN jsonb_typeof(i->'appearedDay')='number' THEN
         (i->>'appearedDay')::numeric BETWEEN 0 AND (p_simulation->>'day')::numeric
         AND trunc((i->>'appearedDay')::numeric)=(i->>'appearedDay')::numeric
       ELSE false END))
   AND NOT EXISTS (
     SELECT 1 FROM jsonb_array_elements((p_simulation->'interventions')
        || coalesce(p_simulation->'unfocusedInterventions','[]'::jsonb)) AS receipt
     GROUP BY receipt->>'id'
     HAVING count(*) > 1 OR NOT bool_and(jsonb_typeof(receipt->'id') IS NOT DISTINCT FROM 'string'
       AND length(receipt->>'id') BETWEEN 1 AND 160))
 ELSE false END
$$;
REVOKE ALL ON FUNCTION public.kq_incident_simulation_valid(jsonb,jsonb) FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.rpc_kq_settle_incidents(p_user_id uuid,p_runs jsonb) RETURNS boolean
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
   -- An arrival is immutable. No disappearance, re-dating or retroactive
   -- generation before (or on) the day included in a restored snapshot.
   IF EXISTS (
     SELECT 1 FROM jsonb_array_elements(r.state->'incidentSimulation'->'incidents') AS prior
     FULL JOIN jsonb_array_elements(entry->'simulation'->'incidents') AS candidate
       ON prior->>'id'=candidate->>'id'
     WHERE candidate IS NULL OR (prior IS NOT NULL AND prior->'appearedDay' IS DISTINCT FROM candidate->'appearedDay')
       OR (prior IS NULL AND (candidate->>'appearedDay')::numeric <= (r.state->'incidentSimulation'->>'day')::numeric)
   ) THEN RAISE EXCEPTION 'kq_incident_invalid_simulation'; END IF;
 END LOOP;
 IF n<>jsonb_array_length(p_runs) THEN RETURN false; END IF;
 -- All rows describe one horizon; no writes have occurred yet.
 IF (SELECT count(DISTINCT x->'simulation'->'day') FROM jsonb_array_elements(p_runs) x)>1
 OR EXISTS (
   SELECT 1 FROM jsonb_array_elements(p_runs) x,
     jsonb_array_elements(x->'simulation'->'incidents') i GROUP BY i->>'id' HAVING count(*)>1
 )
 THEN RAISE EXCEPTION 'kq_incident_invalid_simulation'; END IF;
 UPDATE public.kq_runs target SET state=jsonb_set(target.state,'{incidentSimulation}',x->'simulation',true),
   updated_at=greatest(clock_timestamp(),target.updated_at+interval '1 microsecond')
 FROM jsonb_array_elements(p_runs) x WHERE target.user_id=p_user_id AND target.id=(x->>'id')::uuid
     AND target.state->'incidentSimulation' IS DISTINCT FROM x->'simulation';
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.rpc_kq_settle_incidents(uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_settle_incidents(uuid,jsonb) TO service_role;

COMMIT;
