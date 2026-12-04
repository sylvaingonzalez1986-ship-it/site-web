BEGIN;
SET LOCAL lock_timeout='5s';

-- Reuse the staff transaction, its financial lock, CAS and replay receipt.
-- The service computes the dated legs; this guard checks the corresponding
-- work-day debits before adapting the legacy single-day player validator.
CREATE FUNCTION public.kq_validate_tour_booking(p_user uuid,p_command jsonb,p_state jsonb,p_old jsonb,p_debit integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE worker text:=COALESCE(p_command->>'employeeId','player');
 current_day integer:=public.kq_player_work_day(p_user);
 legs jsonb; leg jsonb; slot text; count_days integer:=0; visits integer:=0; hours numeric;
 old_records jsonb; new_records jsonb; old_used numeric; new_used numeric;
 normalized jsonb:=p_state; tote text;
BEGIN
 IF p_command->>'action' IS DISTINCT FROM 'book-tour' THEN RETURN p_state; END IF;
 IF (p_command->>'expectedDay')::integer IS DISTINCT FROM current_day
  OR p_debit IS DISTINCT FROM (p_command->>'expectedCostCents')::integer
  OR p_command->>'hotel' NOT IN ('budget','comfort','premium')
  OR (p_command->>'appointments')::integer NOT BETWEEN 1 AND 3
 THEN RAISE EXCEPTION 'staff_tour_changed'; END IF;
 SELECT COALESCE(jsonb_agg(t ORDER BY (t->>'day')::integer),'[]'::jsonb) INTO legs
 FROM jsonb_array_elements(p_state->'tasks') t
 WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(COALESCE(p_old->'tasks','[]')) o WHERE o->>'id'=t->>'id');
 IF jsonb_array_length(legs) NOT BETWEEN 1 AND 3 THEN RAISE EXCEPTION 'staff_tour_changed'; END IF;
 tote:=legs->0->'tour'->>'id';
 IF tote IS NULL OR tote IS DISTINCT FROM legs->0->>'id' THEN RAISE EXCEPTION 'staff_tour_changed'; END IF;
 IF worker='player' THEN
  old_records:=COALESCE(p_old->'playerWorkDays','{}');
  new_records:=COALESCE(p_state->'playerWorkDays','{}');
 ELSE
  SELECT e->'workDays' INTO old_records FROM jsonb_array_elements(p_old->'employees') e WHERE e->>'id'=worker AND e->>'status'='active';
  SELECT e->'workDays' INTO new_records FROM jsonb_array_elements(p_state->'employees') e WHERE e->>'id'=worker AND e->>'status'='active';
  IF old_records IS NULL OR new_records IS NULL THEN RAISE EXCEPTION 'staff_tour_changed'; END IF;
 END IF;
 FOR leg IN SELECT * FROM jsonb_array_elements(legs) LOOP
  slot:=(current_day+count_days)::text;
  count_days:=count_days+1;
  hours:=(leg->>'hours')::numeric;
  IF leg->>'employeeId' IS DISTINCT FROM worker OR leg->>'cityId' IS DISTINCT FROM p_command->>'cityId'
   OR leg->>'kind' IS DISTINCT FROM 'sales' OR leg->>'status' IS DISTINCT FROM 'running'
   OR leg->>'day' IS DISTINCT FROM slot OR leg->'tour'->>'id' IS DISTINCT FROM tote
   OR (leg->'tour'->>'part')::integer IS DISTINCT FROM count_days
   OR (leg->'tour'->>'parts')::integer IS DISTINCT FROM jsonb_array_length(legs)
   OR jsonb_typeof(leg->'tour'->'appointments') IS DISTINCT FROM 'array'
   OR public.kq_player_work_day(p_user,(leg->>'startedAt')::timestamptz) IS DISTINCT FROM slot::integer
   OR public.kq_player_work_day(p_user,(leg->>'completesAt')::timestamptz-interval '1 millisecond') IS DISTINCT FROM slot::integer
   OR (leg->>'completesAt')::timestamptz <= (leg->>'startedAt')::timestamptz
   OR hours IS NULL OR hours NOT BETWEEN .5 AND 8 OR mod(hours,.5)<>0
   OR EXISTS(SELECT 1 FROM jsonb_array_elements(COALESCE(p_old->'tasks','[]')) o
         WHERE o->>'employeeId'=worker AND o->>'day'=slot AND o->>'status'='running'
         AND (o->>'completesAt')::timestamptz>(p_state->>'lastSettledAt')::timestamptz)
  THEN RAISE EXCEPTION 'staff_tour_changed'; END IF;
  old_used:=COALESCE((old_records->slot->>'usedHours')::numeric,0);
  new_used:=(new_records->slot->>'usedHours')::numeric;
  IF new_used IS DISTINCT FROM old_used+hours OR new_used>12 THEN RAISE EXCEPTION 'staff_tour_changed'; END IF;
  IF worker='player' THEN
   IF old_records ? slot THEN normalized:=jsonb_set(normalized,ARRAY['playerWorkDays',slot],old_records->slot);
   ELSE normalized:=normalized #- ARRAY['playerWorkDays',slot]; END IF;
  END IF;
  visits:=visits+jsonb_array_length(leg->'tour'->'appointments');
 END LOOP;
 IF visits IS DISTINCT FROM (p_command->>'appointments')::integer THEN RAISE EXCEPTION 'staff_tour_changed'; END IF;
 RETURN normalized;
END $$;
REVOKE ALL ON FUNCTION public.kq_validate_tour_booking(uuid,jsonb,jsonb,jsonb,integer) FROM PUBLIC,anon,authenticated,service_role;

DO $$
DECLARE body text; anchor text; args text;
BEGIN
 body:=pg_get_functiondef('public.rpc_kq_staff_commit(uuid,integer,uuid,jsonb,jsonb,integer,jsonb)'::regprocedure);
 anchor:='''start-team-task'',''settle''';
 IF strpos(body,anchor)=0 THEN RAISE EXCEPTION 'tour_whitelist_drift'; END IF;
 body:=replace(body,anchor,'''start-team-task'',''book-tour'',''settle''');
 anchor:='PERFORM public.kq_player_work_validate_staff(p_user_id,p_command,p_state);';
 IF (length(body)-length(replace(body,anchor,'')))/length(anchor)<>1 THEN RAISE EXCEPTION 'tour_work_validator_drift'; END IF;
 EXECUTE replace(body,anchor,'PERFORM public.kq_player_work_validate_staff(p_user_id,p_command,public.kq_validate_tour_booking(p_user_id,p_command,p_state,account.state,p_debit_cents));');

 SELECT pg_get_function_arguments('public.rpc_kq_staff_snapshot(uuid)'::regprocedure) INTO args;
 ALTER FUNCTION public.rpc_kq_staff_snapshot(uuid) RENAME TO kq_staff_snapshot_before_tours;
 EXECUTE format('CREATE FUNCTION public.rpc_kq_staff_snapshot(%s) RETURNS jsonb
 LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,public AS %L',args,
 'SELECT jsonb_set(public.kq_staff_snapshot_before_tours($1),''{context,tourBookingVersion}'',''1''::jsonb)');
END $$;
REVOKE ALL ON FUNCTION public.kq_staff_snapshot_before_tours(uuid),public.rpc_kq_staff_snapshot(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_staff_snapshot(uuid) TO service_role;

-- Block unrelated personal actions during the confirmed outing, including
-- the overnight interval while a future leg is still running.
DO $$
DECLARE target regprocedure:=COALESCE(to_regprocedure('public.kq_player_work_charge_at(uuid,numeric,timestamptz)'),
 'public.kq_player_work_charge(uuid,numeric)'::regprocedure); body text; anchor text; stamp text;
BEGIN
 body:=pg_get_functiondef(target);
 stamp:=CASE WHEN target=to_regprocedure('public.kq_player_work_charge_at(uuid,numeric,timestamptz)') THEN 'p_at' ELSE 'now()' END;
 anchor:='days:=COALESCE(next_state->''playerWorkDays'',''{}''::JSONB);';
 IF strpos(body,anchor)=0 THEN RAISE EXCEPTION 'tour_charge_drift'; END IF;
 EXECUTE replace(body,anchor,anchor||format($guard$
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(COALESCE(next_state->'tasks','[]')) t
  WHERE t->>'employeeId'='player' AND t ? 'tour' AND t->>'status'='running' AND (t->>'completesAt')::timestamptz>%s)
 THEN RAISE EXCEPTION 'player_tour_busy'; END IF;
 $guard$,stamp));
END $$;
COMMIT;
