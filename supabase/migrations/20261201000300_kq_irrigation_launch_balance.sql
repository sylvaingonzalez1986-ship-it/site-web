BEGIN;

-- Reuse the canonical projections, including their later pricing and wear fixes.
-- Version 1 remains replayable for runs already launched with that contract.
CREATE FUNCTION pg_temp.kq_irrigation_balance_patch(target regprocedure, old_text text, new_text text)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE body text := replace(pg_get_functiondef(target),chr(13),'');
BEGIN
 IF length(body) - length(replace(body,old_text,'')) <> length(old_text) THEN
  RAISE EXCEPTION 'irrigation balance migration drift in %', target;
 END IF;
 EXECUTE replace(body,old_text,new_text);
END $$;

SELECT pg_temp.kq_irrigation_balance_patch('public.kq_warehouse_options_projection(jsonb)',
 $$IF p_state->'preparationVersion'='1'::jsonb THEN$$,
 $$IF p_state->'preparationVersion' IN ('1'::jsonb,'2'::jsonb) THEN$$);
SELECT pg_temp.kq_irrigation_balance_patch('public.kq_warehouse_options_projection(jsonb)',
 $$IF p_state->'preparationVersion'='1'::jsonb AND (option->>'family' IN ('nutrition','hygiene') OR code='SIM-WATER-03') THEN$$,
 $$IF (p_state->'preparationVersion' IN ('1'::jsonb,'2'::jsonb) AND (option->>'family' IN ('nutrition','hygiene') OR code='SIM-WATER-03'))
    OR (p_state->'preparationVersion'='2'::jsonb AND option->>'family'='water') THEN$$);
SELECT pg_temp.kq_irrigation_balance_patch('public.kq_warehouse_condition_projection(jsonb)',
 $$CASE WHEN p_warehouse->'preparationVersion'='1'::jsonb
  THEN '{"preparationVersion":1}'::jsonb ELSE '{}'::jsonb END$$,
 $$CASE WHEN p_warehouse ? 'preparationVersion' THEN jsonb_build_object('preparationVersion',p_warehouse->'preparationVersion') ELSE '{}'::jsonb END$$);
SELECT pg_temp.kq_irrigation_balance_patch('public.kq_warehouse_validate_options_before_condition(jsonb)',
 $$p_warehouse->'preparationVersion'<>'1'::jsonb$$,
 $$p_warehouse->'preparationVersion' NOT IN ('1'::jsonb,'2'::jsonb)$$);
SELECT pg_temp.kq_irrigation_balance_patch('public.kq_warehouse_validate_options_before_condition(jsonb)',
 $$CASE WHEN p_warehouse->'preparationVersion'='1'::jsonb THEN '{"preparationVersion":1}'::jsonb ELSE '{}'::jsonb END$$,
 $$CASE WHEN p_warehouse ? 'preparationVersion' THEN jsonb_build_object('preparationVersion',p_warehouse->'preparationVersion') ELSE '{}'::jsonb END$$);
SELECT pg_temp.kq_irrigation_balance_patch('public.kq_warehouse_launch_preparations(uuid,uuid,uuid[],jsonb,text)',
 $$leader.state#>>'{warehouse,preparationVersion}' IS DISTINCT FROM '1'$$,
 $$coalesce(leader.state#>>'{warehouse,preparationVersion}','') NOT IN ('1','2')$$);
SELECT pg_temp.kq_irrigation_balance_patch('public.kq_warehouse_launch_preparations(uuid,uuid,uuid[],jsonb,text)',
 $$run.state#>>'{warehouse,preparationVersion}' IS DISTINCT FROM '1'$$,
 $$coalesce(run.state#>>'{warehouse,preparationVersion}','') NOT IN ('1','2')$$);
COMMIT;
