BEGIN;
SET LOCAL lock_timeout='5s';

-- Preserve the cost already checked by the server, only at insertion of the
-- authoritative receipt. No new charge, no backfill, no public API or IDs.
-- The four actions below validate both expected fields before charging and
-- inserting the receipt. The old 16-event bound and lifecycle markers stay.
DO $apply$
DECLARE fn regprocedure:='public.kq_bed_log_receipt()'::regprocedure;
 body text:=replace(pg_get_functiondef(fn),E'\r\n',E'\n');
 declaration text:='DECLARE cmd text';
 call_text text:='PERFORM public.kq_bed_log_action(NEW.user_id,zone,k,detail,clock_timestamp());';
BEGIN
 IF position('journal_stamp timestamptz' in body)>0 THEN RETURN; END IF;
 IF length(body)-length(replace(body,declaration,''))<>length(declaration)
 OR length(body)-length(replace(body,call_text,''))<>length(call_text)
 THEN RAISE EXCEPTION 'kq_bed_journal_cost_drift'; END IF;
 body:=replace(body,declaration,'DECLARE journal_stamp timestamptz; journal_cents numeric; journal_minutes numeric; cmd text');
 body:=replace(body,call_text,$s$
 journal_stamp:=clock_timestamp();
 PERFORM public.kq_bed_log_action(NEW.user_id,zone,k,detail,journal_stamp);
 IF cmd IN ('bed-mulch','bed-mulch-mix','bed-mulch-topup','bed-mulch-remove')
    AND jsonb_typeof(NEW.command->'expectedCents')='number'
    AND jsonb_typeof(NEW.command->'expectedMinutes')='number'
 THEN
  journal_cents:=(NEW.command->>'expectedCents')::numeric;
  journal_minutes:=(NEW.command->>'expectedMinutes')::numeric;
  IF journal_cents=trunc(journal_cents) AND journal_cents BETWEEN 0 AND 999999999999999
   AND journal_minutes=trunc(journal_minutes) AND journal_minutes BETWEEN 0 AND 720 THEN
  -- Only annotate the event just appended at this timestamp. Delayed events
  -- that are not the last entry stay without cost rather than misattribute it.
  UPDATE public.kq_bed_timeline t
  SET events=jsonb_set(t.events,ARRAY[(jsonb_array_length(t.events)-1)::text,'cost'],
   jsonb_build_object('cents',journal_cents::bigint,'minutes',journal_minutes::int))
  WHERE t.user_id=NEW.user_id AND t.zone_id=zone
   AND (t.events->-1->>'at')::timestamptz=journal_stamp
   AND t.events->-1->>'kind'=k
   AND t.events->-1->>'detail' IS NOT DISTINCT FROM detail
   AND NOT (t.events->-1 ? 'cost');
  END IF;
 END IF;$s$);
 EXECUTE body;
END $apply$;
-- The checkpoint remains an ecological reading, not a financial receipt.
DO $apply$
DECLARE fn regprocedure:='public.kq_living_bed_snapshot(uuid)'::regprocedure;
 body text:=replace(pg_get_functiondef(fn),E'\r\n',E'\n');
 needle text:=$s$IF base#>ARRAY['beds',p.zone_id] IS NULL THEN CONTINUE; END IF;$s$;
 replacement text:=$s$IF base#>ARRAY['beds',p.zone_id] IS NULL THEN CONTINUE; END IF;
  base:=base#-ARRAY['beds',p.zone_id,'timeline','checkpoint','cost'];$s$;
BEGIN
 IF position(replacement in body)>0 THEN RETURN; END IF;
 IF length(body)-length(replace(body,needle,''))<>length(needle)
 THEN RAISE EXCEPTION 'kq_bed_journal_checkpoint_drift'; END IF;
 EXECUTE replace(body,needle,replacement);
END $apply$;
REVOKE ALL ON FUNCTION public.kq_bed_log_receipt() FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
