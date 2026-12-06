BEGIN;
SET LOCAL lock_timeout='5s';

-- Keep the nominal deadline in the record. A ready lot stays ready, and an
-- uncompleted lot is projected using only the remaining time at cutover.
CREATE FUNCTION public.kq_storage_effective_ready(p_state JSONB) RETURNS TIMESTAMPTZ
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT public.kq_game_elapsed_deadline(started,extract(epoch FROM signed_ready-started),public.rpc_kq_game_clock_cutover())
 FROM (SELECT (p_state->>'curingStartedAt')::TIMESTAMPTZ started,(p_state->>'readyAt')::TIMESTAMPTZ signed_ready) clock
$$;
REVOKE ALL ON FUNCTION public.kq_storage_effective_ready(JSONB) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION pg_temp.kq_clock_curing_patch(target REGPROCEDURE, old_text TEXT, new_text TEXT) RETURNS VOID
LANGUAGE plpgsql AS $$
DECLARE body TEXT:=pg_get_functiondef(target);
BEGIN
 IF (length(body)-length(replace(body,old_text,'')))/length(old_text)<>1
 THEN RAISE EXCEPTION 'clock_curing_definition_changed: %',target; END IF;
 EXECUTE replace(body,old_text,new_text);
END $$;

SELECT pg_temp.kq_clock_curing_patch('public.kq_storage_settle(jsonb,timestamptz)',
 $a$GREATEST(0,EXTRACT(EPOCH FROM(LEAST(p_until,(p_state->>'readyAt')::TIMESTAMPTZ)
   -GREATEST((p_state->>'lastSettledAt')::TIMESTAMPTZ,(p_state->>'curingStartedAt')::TIMESTAMPTZ)))*1000)$a$,
 $b$public.kq_game_elapsed_seconds(
   GREATEST((p_state->>'lastSettledAt')::TIMESTAMPTZ,(p_state->>'curingStartedAt')::TIMESTAMPTZ),
   LEAST(p_until,public.kq_storage_effective_ready(p_state)),public.rpc_kq_game_clock_cutover())*1000$b$);

SELECT pg_temp.kq_clock_curing_patch('public.kq_storage_condition_before_jury(jsonb,numeric,timestamptz)',
 $a$ready_at TIMESTAMPTZ:=(p_state->>'readyAt')::TIMESTAMPTZ;$a$,
 $b$ready_at TIMESTAMPTZ:=public.kq_storage_effective_ready(p_state);$b$);
SELECT pg_temp.kq_clock_curing_patch('public.kq_storage_condition_before_jury(jsonb,numeric,timestamptz)',
 $a$duration:=EXTRACT(EPOCH FROM(ready_at-start_at))*1000;$a$,
 $b$duration:=EXTRACT(EPOCH FROM((p_state->>'readyAt')::TIMESTAMPTZ-start_at))*1000;$b$);

-- The live definitions are composed by earlier migrations. Change only a
-- cast of readyAt from a known storage state alias in code reading that table,
-- or the exact lock-and-validate jury gate. Do not touch league windows,
-- manufacturing segment clocks, data, or any real shop checkout deadline.
DO $installer$
DECLARE proc RECORD; body TEXT; next_body TEXT;
 pattern TEXT:=$re$\(((?:s|lot|storage)\.state)\s*->>\s*'readyAt'\)\s*::\s*timestamptz$re$;
 patched INTEGER:=0;
BEGIN
 FOR proc IN SELECT p.oid FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace
  WHERE n.nspname='public' AND p.prokind='f' AND p.prosrc ~* pattern
  AND (p.prosrc ILIKE '%kq_storage_lots%' OR p.prosrc ILIKE '%kq_storage_lots%rowtype%')
 LOOP
  body:=pg_get_functiondef(proc.oid);
  next_body:=regexp_replace(body,pattern,'public.kq_storage_effective_ready(\1)','gi');
  IF next_body=body OR next_body ~* pattern THEN RAISE EXCEPTION 'clock_curing_gate_drift: %',proc.oid::regprocedure; END IF;
  EXECUTE next_body;
  patched:=patched+1;
 END LOOP;
 IF patched=0 THEN RAISE EXCEPTION 'clock_curing_gates_missing'; END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_proc p WHERE p.oid='public.kq_storage_prepare_jury(uuid,jsonb)'::regprocedure
   AND p.prosrc NOT LIKE '%public.kq_storage_effective_ready(lot.state)%')
 THEN RAISE EXCEPTION 'clock_curing_jury_guard_missing'; END IF;
END
$installer$;
COMMIT;
