BEGIN;
SET LOCAL lock_timeout='5s';

-- Authorisation is still in game days; the actual invoice date and amount
-- remain authoritative. Never rewrite issued invoices or payment evidence.
DO $installer$
DECLARE definition TEXT; old_limit TEXT:='i.due_at<=now()+(rules->>''supplierDueDays'')::INTEGER*interval ''4 hours''';
 new_limit TEXT:='i.due_at<=public.kq_game_elapsed_deadline(now(),(rules->>''supplierDueDays'')::INTEGER*14400,public.rpc_kq_game_clock_cutover())';
BEGIN
 definition:=pg_get_functiondef('public.kq_staff_process_administration(uuid,jsonb,jsonb)'::regprocedure);
 IF (length(definition)-length(replace(definition,old_limit,'')))/length(old_limit)<>1
 THEN RAISE EXCEPTION 'clock_admin_deadline_definition_changed'; END IF;
 EXECUTE replace(definition,old_limit,new_limit);
END
$installer$;
REVOKE ALL ON FUNCTION public.kq_staff_process_administration(UUID,JSONB,JSONB) FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
