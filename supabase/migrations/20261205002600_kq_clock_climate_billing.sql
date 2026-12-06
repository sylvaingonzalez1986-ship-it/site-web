BEGIN;
SET LOCAL lock_timeout='5s';

-- Months spanning the cutover last between 40 and 120 real hours.
-- Paid historical rows are never updated or reconstructed.
DO $installer$
DECLARE target REGCLASS; found_name NAME;
BEGIN
 FOR target IN SELECT unnest(ARRAY['public.kq_storage_climate_accounts'::regclass,'public.kq_storage_climate_invoices'::regclass]) LOOP
  SELECT conname INTO STRICT found_name FROM pg_constraint WHERE conrelid=target AND contype='c'
   AND pg_get_constraintdef(oid) LIKE '%120:00:00%';
  EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I',target,found_name);
 END LOOP;
END
$installer$;
ALTER TABLE public.kq_storage_climate_accounts ADD CONSTRAINT kq_climate_game_month_length
 CHECK(next_billing_at-period_started_at BETWEEN interval '40 hours' AND interval '120 hours');
ALTER TABLE public.kq_storage_climate_invoices ADD CONSTRAINT kq_climate_invoice_game_month_length
 CHECK(period_ended_at-period_started_at BETWEEN interval '40 hours' AND interval '120 hours');

CREATE FUNCTION pg_temp.kq_clock_climate_patch(target REGPROCEDURE, old_text TEXT, new_text TEXT) RETURNS VOID
LANGUAGE plpgsql AS $$
DECLARE body TEXT:=pg_get_functiondef(target);
BEGIN
 IF (length(body)-length(replace(body,old_text,'')))/length(old_text)<>1
 THEN RAISE EXCEPTION 'clock_climate_definition_changed: %',target; END IF;
 EXECUTE replace(body,old_text,new_text);
END $$;

SELECT pg_temp.kq_clock_climate_patch('public.kq_storage_climate_settle_until(uuid,timestamptz)',
 $a$elapsed NUMERIC; credit INTEGER;$a$,
 $b$elapsed NUMERIC; credit INTEGER; cutover TIMESTAMPTZ:=public.rpc_kq_game_clock_cutover();$b$);
SELECT pg_temp.kq_clock_climate_patch('public.kq_storage_climate_settle_until(uuid,timestamptz)',
 $a$IF NOT FOUND OR p_until<=a.settled_at THEN RETURN; END IF;$a$,
 $b$IF NOT FOUND OR p_until<a.settled_at THEN RETURN; END IF;
 IF cutover<=p_until THEN
  a.next_billing_at:=public.kq_game_elapsed_deadline(a.period_started_at,432000,cutover);
  IF a.next_billing_at<a.settled_at THEN RAISE EXCEPTION 'storage_climate_cutover_late'; END IF;
 ELSIF p_until=a.settled_at THEN RETURN;
 END IF;$b$);
SELECT pg_temp.kq_clock_climate_patch('public.kq_storage_climate_settle_until(uuid,timestamptz)',
 $a$elapsed:=GREATEST(0,EXTRACT(EPOCH FROM(stop_at-a.settled_at)));$a$,
 $b$elapsed:=public.kq_game_elapsed_seconds(a.settled_at,stop_at,cutover);$b$);
SELECT pg_temp.kq_clock_climate_patch('public.kq_storage_climate_settle_until(uuid,timestamptz)',
 $a$a.next_billing_at:=a.next_billing_at+interval '120 hours';$a$,
 $b$a.next_billing_at:=public.kq_game_elapsed_deadline(a.period_started_at,432000,cutover);$b$);
SELECT pg_temp.kq_clock_climate_patch('public.kq_storage_climate_settle_until(uuid,timestamptz)',
 $a$elapsed:=floor(EXTRACT(EPOCH FROM(p_until-a.period_started_at))/432000);
   a.period_started_at:=a.period_started_at+elapsed*interval '120 hours';
   a.next_billing_at:=a.period_started_at+interval '120 hours';$a$,
 $b$elapsed:=floor(public.kq_game_elapsed_seconds(a.period_started_at,p_until,cutover)/432000);
   a.period_started_at:=public.kq_game_elapsed_deadline(a.period_started_at,elapsed*432000,cutover);
   a.next_billing_at:=public.kq_game_elapsed_deadline(a.period_started_at,432000,cutover);$b$);
SELECT pg_temp.kq_clock_climate_patch('public.kq_storage_climate_change(uuid,jsonb,timestamptz)',
 $a$p_at,p_at+interval '120 hours',p_at)$a$,
 $b$p_at,public.kq_game_elapsed_deadline(p_at,432000,public.rpc_kq_game_clock_cutover()),p_at)$b$);
SELECT pg_temp.kq_clock_climate_patch('public.kq_storage_climate_snapshot(uuid)',
 $a$GREATEST(0,EXTRACT(EPOCH FROM(LEAST(now(),a.next_billing_at)-a.settled_at)))$a$,
 $b$COALESCE(public.kq_game_elapsed_seconds(a.settled_at,LEAST(now(),a.next_billing_at),public.rpc_kq_game_clock_cutover()),0)$b$);
COMMIT;
