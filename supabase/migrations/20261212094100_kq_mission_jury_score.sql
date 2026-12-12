BEGIN;
-- Align the cured quality counter with Commerce. Do not edit issued claims,
-- jury_flowers (training/ranked only), historical lots or other clock patches.
DO $guard$
DECLARE
 body text:=pg_get_functiondef('public.kq_mission_metrics_before_progression(uuid)'::regprocedure);
 needle text:='COALESCE(m.jury_score,public.kq_storage_verdict_score(s.flower_id),';
BEGIN
 IF (length(body)-length(replace(body,needle,'')))<>length(needle) THEN
  RAISE EXCEPTION 'kq_mission_quality_definition_changed';
 END IF;
 EXECUTE replace(body,needle,$score$COALESCE(m.jury_score,
   CASE WHEN jsonb_typeof(s.state#>'{individualJury,scoreTenths}')='number'
    AND s.state#>>'{individualJury,scoreTenths}' ~ '^([0-9]{1,2}|100)$'
    AND jsonb_typeof(s.state#>'{individualJury,units}')='number'
    AND s.state#>>'{individualJury,units}' ~ '^[1-9][0-9]*$'
    AND s.state#>>'{individualJury,judgedAt}' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T'
    THEN (s.state#>>'{individualJury,scoreTenths}')::numeric/10 END,
   public.kq_storage_verdict_score(s.flower_id),$score$);
END $guard$;
COMMIT;
