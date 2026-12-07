BEGIN;

-- Incidents formerly measured absolute days in legacy 4-hour units.
-- Keep every stored day, due date and persistent consequence before this
-- instant; use the game's x3 cadence only for additional elapsed time.
-- Capture the install instant once even if the script is replayed.
DO $migration$
BEGIN
 IF to_regprocedure('public.rpc_kq_incident_clock_cutover()') IS NULL THEN
   EXECUTE format(
     'CREATE FUNCTION public.rpc_kq_incident_clock_cutover() RETURNS timestamptz LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '''' AS %L',
     format('SELECT %L::timestamptz', statement_timestamp())
   );
 END IF;
END
$migration$;

REVOKE ALL ON FUNCTION public.rpc_kq_incident_clock_cutover() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_incident_clock_cutover() TO service_role;

-- Keep the generic sanity ceiling aligned with the same clock. The service
-- still derives each player's exact day from the DB timestamp and their own
-- business origin; that clock and revision aren't accepted from a browser.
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
   AND (p_simulation->>'lastGeneratedId')::numeric BETWEEN 0 AND 9007199254740991
   AND trunc((p_simulation->>'lastGeneratedId')::numeric)=(p_simulation->>'lastGeneratedId')::numeric
   AND jsonb_array_length(p_simulation->'incidents')<=1024
   AND jsonb_array_length(p_simulation->'interventions')
       + COALESCE(jsonb_array_length(p_simulation->'unfocusedInterventions'),0)<=4096
 ELSE false END
$$;
REVOKE ALL ON FUNCTION public.kq_incident_simulation_valid(jsonb,jsonb) FROM PUBLIC, anon, authenticated, service_role;

COMMIT;
