BEGIN;
SET LOCAL lock_timeout='5s';

-- Protect the private, server-created plan on every existing incident write
-- (settlement, observation, warehouse care, TCO). No rewrite of old saves.
DO $patch$
DECLARE definition text; token text:=$a$AND jsonb_array_length(p_simulation->'incidents')<=1024$a$;
BEGIN
 definition:=replace(pg_get_functiondef('public.kq_incident_simulation_valid(jsonb,jsonb)'::regprocedure),E'\r\n',E'\n');
 IF length(definition)-length(replace(definition,token,''))<>length(token) THEN
  RAISE EXCEPTION 'kq_incident_calendar_v2_validator_drift';
 END IF;
 EXECUTE replace(definition,token,token||$a$
 AND (p_simulation->'calendarV2') IS NOT DISTINCT FROM (p_previous->'calendarV2')
 AND (NOT (p_simulation ? 'calendarV2') OR (
   jsonb_typeof(p_simulation->'calendarV2')='object'
   AND p_simulation#>'{calendarV2,version}'='2'::jsonb
   AND (p_simulation->'seedKey') IS NOT DISTINCT FROM (p_previous->'seedKey')
 ))$a$);
END $patch$;
REVOKE ALL ON FUNCTION public.kq_incident_simulation_valid(jsonb,jsonb) FROM PUBLIC,anon,authenticated,service_role;

-- Some actions replace the complete run state rather than call the incident
-- validator. Reject any attempt to inject, alter, erase or reseed a pilot plan
-- on those paths as well. This does not touch the state of a legacy run.
CREATE FUNCTION public.kq_incident_calendar_v2_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF OLD.state#>'{incidentSimulation,calendarV2}' IS DISTINCT FROM NEW.state#>'{incidentSimulation,calendarV2}'
 OR (OLD.state#>'{incidentSimulation,calendarV2}' IS NOT NULL AND
     OLD.state#>'{incidentSimulation,seedKey}' IS DISTINCT FROM NEW.state#>'{incidentSimulation,seedKey}')
 THEN RAISE EXCEPTION 'kq_incident_calendar_v2_immutable'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_incident_calendar_v2_guard AFTER UPDATE OF state ON public.kq_runs
 FOR EACH ROW EXECUTE FUNCTION public.kq_incident_calendar_v2_guard();
REVOKE ALL ON FUNCTION public.kq_incident_calendar_v2_guard() FROM PUBLIC,anon,authenticated,service_role;

-- The AFTER guard sees the state after all BEFORE projection triggers; a rejection rolls back the full transaction.
-- A release flag and a named user allowlist are necessary but not sufficient
-- at sowing: the server checks this exact capability before creating a plan.
CREATE FUNCTION public.rpc_kq_incident_calendar_v2_available()
RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $$ SELECT true $$;
REVOKE ALL ON FUNCTION public.rpc_kq_incident_calendar_v2_available() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_incident_calendar_v2_available() TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
