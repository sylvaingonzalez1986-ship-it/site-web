BEGIN;
SET LOCAL lock_timeout='5s';

-- Old signed reservations retain their timestamps. Only a new reservation
-- must match the common calendar. Its salary calculation stays in work hours.
DO $$
DECLARE target REGPROCEDURE:='public.kq_staff_production_validate(uuid,jsonb,jsonb,jsonb)';
 body TEXT:=pg_get_functiondef(target);
 old_duration TEXT:=$a$OR finishes-starts<>duration*interval '10 minutes'$a$;
 new_duration TEXT:=$b$OR (old_task IS NULL AND abs(extract(epoch FROM(
     finishes-public.kq_game_elapsed_deadline(starts,duration*600,public.rpc_kq_game_clock_cutover()))))>=0.001)$b$;
 old_contract TEXT:=$a$finishes>COALESCE((employee->>'endsAt')::TIMESTAMPTZ,'infinity')$a$;
 new_contract TEXT:=$b$finishes>COALESCE(public.kq_staff_effective_contract_end(employee),'infinity')$b$;
BEGIN
 IF (length(body)-length(replace(body,old_duration,'')))/length(old_duration)<>1
 OR (length(body)-length(replace(body,old_contract,'')))/length(old_contract)<>1
 THEN RAISE EXCEPTION 'clock_staff_production_definition_changed'; END IF;
 EXECUTE replace(replace(body,old_duration,new_duration),old_contract,new_contract);
END $$;
COMMIT;
