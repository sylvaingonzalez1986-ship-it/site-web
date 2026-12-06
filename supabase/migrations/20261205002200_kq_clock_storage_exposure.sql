BEGIN;
SET LOCAL lock_timeout='5s';

CREATE FUNCTION pg_temp.kq_clock_storage_patch(target REGPROCEDURE, old_text TEXT, new_text TEXT) RETURNS VOID
LANGUAGE plpgsql AS $$
DECLARE body TEXT:=pg_get_functiondef(target);
BEGIN
 IF (length(body)-length(replace(body,old_text,'')))/length(old_text)<>1
 THEN RAISE EXCEPTION 'clock_storage_definition_changed: %',target; END IF;
 EXECUTE replace(body,old_text,new_text);
END $$;

-- Existing weighted exposure is conserved. Only the delta since the last
-- saved timestamp is integrated across the cutover. Curing remains separate.
ALTER FUNCTION public.kq_storage_settle(JSONB,TIMESTAMPTZ) STABLE;
SELECT pg_temp.kq_clock_storage_patch('public.kq_storage_settle(jsonb,timestamptz)',
 $a$GREATEST(0,EXTRACT(EPOCH FROM(p_until-(p_state->>'lastSettledAt')::TIMESTAMPTZ))*1000)$a$,
 $b$public.kq_game_elapsed_seconds((p_state->>'lastSettledAt')::TIMESTAMPTZ,p_until,public.rpc_kq_game_clock_cutover())*1000$b$);

ALTER FUNCTION public.kq_storage_condition_before_jury(JSONB,NUMERIC,TIMESTAMPTZ) STABLE;
ALTER FUNCTION public.kq_storage_condition(JSONB,NUMERIC,TIMESTAMPTZ) STABLE;
SELECT pg_temp.kq_clock_storage_patch('public.kq_storage_condition_before_jury(jsonb,numeric,timestamptz)',
 $a$ eval_at:=GREATEST(last_at,start_at+floor(GREATEST(0,EXTRACT(EPOCH FROM(GREATEST(p_now,last_at)-start_at)))/14400)*interval '4 hours');$a$,
 $b$ eval_at:=GREATEST(last_at,public.kq_game_elapsed_deadline(start_at,
  floor(public.kq_game_elapsed_seconds(start_at,GREATEST(p_now,last_at),public.rpc_kq_game_clock_cutover())/14400)*14400,
  public.rpc_kq_game_clock_cutover()));$b$);
SELECT pg_temp.kq_clock_storage_patch('public.kq_storage_condition_before_jury(jsonb,numeric,timestamptz)',
 $a$ next_at:=start_at+(floor(GREATEST(0,EXTRACT(EPOCH FROM(GREATEST(p_now,last_at)-start_at)))/14400)+1)*interval '4 hours';$a$,
 $b$ next_at:=public.kq_game_elapsed_deadline(start_at,
  (floor(public.kq_game_elapsed_seconds(start_at,GREATEST(p_now,last_at),public.rpc_kq_game_clock_cutover())/14400)+1)*14400,
  public.rpc_kq_game_clock_cutover());$b$);

CREATE FUNCTION public.kq_storage_clock_snapshot(payload JSONB) RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT CASE WHEN cutover IS NULL THEN payload ELSE payload||jsonb_build_object('gameClockCutoverAt',cutover) END
 FROM public.rpc_kq_game_clock_cutover() cutover
$$;
REVOKE ALL ON FUNCTION public.kq_storage_clock_snapshot(JSONB) FROM PUBLIC,anon,authenticated,service_role;

ALTER FUNCTION public.kq_storage_snapshot(UUID,BOOLEAN) RENAME TO kq_storage_snapshot_before_game_clock;
CREATE FUNCTION public.kq_storage_snapshot(p_user_id UUID,p_active_only BOOLEAN) RETURNS JSONB
LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 SELECT public.kq_storage_clock_snapshot(public.kq_storage_snapshot_before_game_clock(p_user_id,p_active_only))
$$;
REVOKE ALL ON FUNCTION public.kq_storage_snapshot(UUID,BOOLEAN),public.kq_storage_snapshot_before_game_clock(UUID,BOOLEAN)
 FROM PUBLIC,anon,authenticated,service_role;

ALTER FUNCTION public.rpc_kq_commerce_state(UUID) RENAME TO kq_commerce_state_before_game_clock;
CREATE FUNCTION public.rpc_kq_commerce_state(p_user_id UUID) RETURNS JSONB
LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 SELECT public.kq_storage_clock_snapshot(public.kq_commerce_state_before_game_clock(p_user_id))
$$;
REVOKE ALL ON FUNCTION public.rpc_kq_commerce_state(UUID),public.kq_commerce_state_before_game_clock(UUID) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_commerce_state(UUID) TO service_role;
COMMIT;
