BEGIN;
SET LOCAL lock_timeout='5s';

-- Existing signed work intervals are evidence; only newly booked work is
-- converted. A shortened animation never reduces the work-hour ledger.
CREATE FUNCTION pg_temp.kq_clock_clean_patch(target REGPROCEDURE, old_text TEXT, new_text TEXT) RETURNS VOID
LANGUAGE plpgsql AS $$
DECLARE body TEXT:=pg_get_functiondef(target);
BEGIN
 IF (length(body)-length(replace(body,old_text,'')))/length(old_text)<>1
 THEN RAISE EXCEPTION 'clock_cleaning_definition_changed: %',target; END IF;
 EXECUTE replace(body,old_text,new_text);
END $$;

SELECT pg_temp.kq_clock_clean_patch('public.kq_warehouse_book_cleaning(uuid,uuid,text,text,timestamptz,timestamptz)',
 $a$finish:=p_at+hours*interval '10 minutes';$a$,
 $b$finish:=public.kq_game_elapsed_deadline(p_at,hours*600,public.rpc_kq_game_clock_cutover());$b$);
SELECT pg_temp.kq_clock_clean_patch('public.kq_warehouse_book_cleaning(uuid,uuid,text,text,timestamptz,timestamptz)',
 $a$finish>p_origin+game_day*interval '4 hours'$a$,
 $b$finish>public.kq_game_elapsed_deadline(p_origin,game_day::numeric*14400,public.rpc_kq_game_clock_cutover())$b$);
SELECT pg_temp.kq_clock_clean_patch('public.kq_warehouse_book_cleaning(uuid,uuid,text,text,timestamptz,timestamptz)',
 $a$coalesce((e->>'endsAt')::timestamptz,finish)$a$,
 $b$coalesce(public.kq_staff_effective_contract_end(e),finish)$b$);
SELECT pg_temp.kq_clock_clean_patch('public.kq_warehouse_book_cleaning(uuid,uuid,text,text,timestamptz,timestamptz)',
 $a$ends_at+interval '28 hours'>=finish$a$,
 $b$public.kq_game_elapsed_deadline(ends_at,100800,public.rpc_kq_game_clock_cutover())>=finish$b$);
SELECT pg_temp.kq_clock_clean_patch('public.kq_warehouse_cleaning_status(uuid,text,timestamptz)',
 $a$finished.ends_at+interval '28 hours'$a$,
 $b$public.kq_game_elapsed_deadline(finished.ends_at,100800,public.rpc_kq_game_clock_cutover())$b$);
SELECT pg_temp.kq_clock_clean_patch('public.kq_team_work_receipts(uuid)',
 $a$CASE WHEN care_status IS NULL THEN extract(epoch FROM ends_at-starts_at)/600$a$,
 $b$CASE WHEN care_status IS NULL THEN CASE step WHEN 'vacuum' THEN .5 WHEN 'mop' THEN 1 ELSE extract(epoch FROM ends_at-starts_at)/600 END$b$);
COMMIT;
