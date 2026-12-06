BEGIN;
SET LOCAL lock_timeout='5s';

-- The handling function only inspects newly scheduled shared-trim shifts.
-- Historical reservations and pinned equipment rates are not rewritten.
DO $$
DECLARE body TEXT:=pg_get_functiondef('public.kq_staff_apply_trim_handling(uuid,jsonb,jsonb)'::regprocedure);
 anchor TEXT:=$a$OR jsonb_typeof(task->'trimRateGramsPerHour') IS DISTINCT FROM 'number' THEN$a$;
 next_anchor TEXT:=$b$OR jsonb_typeof(task->'trimRateGramsPerHour') IS DISTINCT FROM 'number'
   OR (task->>'startedAt')::TIMESTAMPTZ IS NULL
   OR (task->>'completesAt')::TIMESTAMPTZ IS NULL
   OR (task->>'hours')::NUMERIC IS NULL
   OR (task->>'hours')::NUMERIC NOT BETWEEN .5 AND 12
   OR mod((task->>'hours')::NUMERIC,.5)<>0
   OR abs(extract(epoch FROM((task->>'completesAt')::TIMESTAMPTZ-public.kq_game_elapsed_deadline(
     (task->>'startedAt')::TIMESTAMPTZ,(task->>'hours')::NUMERIC*600,public.rpc_kq_game_clock_cutover()))))>=0.001 THEN$b$;
BEGIN
 IF (length(body)-length(replace(body,anchor,'')))/length(anchor)<>1 THEN RAISE EXCEPTION 'clock_trim_definition_changed'; END IF;
 EXECUTE replace(body,anchor,next_anchor);
END $$;
COMMIT;
