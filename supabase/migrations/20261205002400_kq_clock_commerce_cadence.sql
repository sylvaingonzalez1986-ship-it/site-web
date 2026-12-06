BEGIN;
SET LOCAL lock_timeout='5s';

-- One marker accompanies the row lock, not the browser. Amounts already
-- reserved or paid and their evidence are never modified by reconciliation.
ALTER TABLE public.kq_commerce_accounts ADD COLUMN game_clock_cutover_at TIMESTAMPTZ;

CREATE FUNCTION pg_temp.kq_clock_commerce_patch(target REGPROCEDURE, old_text TEXT, new_text TEXT) RETURNS VOID
LANGUAGE plpgsql AS $$
DECLARE body TEXT:=pg_get_functiondef(target);
BEGIN
 IF (length(body)-length(replace(body,old_text,'')))/length(old_text)<>1
 THEN RAISE EXCEPTION 'clock_commerce_definition_changed: %',target; END IF;
 EXECUTE replace(body,old_text,new_text);
END $$;

SELECT pg_temp.kq_clock_commerce_patch('public.kq_online_business_at(uuid,timestamptz)',
 $a$invoice public.kq_lab_invoices%ROWTYPE; periods BIGINT; changed BOOLEAN:=false;$a$,
 $b$invoice public.kq_lab_invoices%ROWTYPE; periods BIGINT; changed BOOLEAN:=false;
 cutover TIMESTAMPTZ:=public.rpc_kq_game_clock_cutover();$b$);
SELECT pg_temp.kq_clock_commerce_patch('public.kq_online_business_at(uuid,timestamptz)',
 $a$SELECT * INTO a FROM public.kq_commerce_accounts WHERE user_id=p_user FOR UPDATE;$a$,
 $b$SELECT * INTO a FROM public.kq_commerce_accounts WHERE user_id=p_user FOR UPDATE;
 IF cutover<=p_until AND a.game_clock_cutover_at IS NULL THEN
  UPDATE public.kq_commerce_accounts SET
   vat_next_settlement_at=public.kq_retime_culture_deadline(a.vat_next_settlement_at,greatest(cutover,a.business_started_at)),
   shop_paid_until=CASE WHEN a.shop_paid_until IS NOT NULL AND NOT a.shop_suspended
    THEN public.kq_retime_culture_deadline(a.shop_paid_until,greatest(cutover,a.shop_created_at))
    ELSE a.shop_paid_until END,
   game_clock_cutover_at=cutover,revision=revision+1
  WHERE user_id=p_user RETURNING * INTO a;
 ELSIF a.game_clock_cutover_at IS NOT NULL AND a.game_clock_cutover_at IS DISTINCT FROM cutover THEN
  RAISE EXCEPTION 'clock_commerce_cutover_changed';
 END IF;$b$);
SELECT pg_temp.kq_clock_commerce_patch('public.kq_online_business_at(uuid,timestamptz)',
 $a$vat_next_settlement_at=vat_next_settlement_at+periods*interval '120 hours'$a$,
 $b$vat_next_settlement_at=public.kq_game_elapsed_deadline(vat_next_settlement_at,periods*432000,cutover)$b$);
SELECT pg_temp.kq_clock_commerce_patch('public.kq_online_business_at(uuid,timestamptz)',
 $a$shop_paid_until=shop_paid_until+interval '120 hours'$a$,
 $b$shop_paid_until=public.kq_game_elapsed_deadline(shop_paid_until,432000,cutover)$b$);
SELECT pg_temp.kq_clock_commerce_patch('public.kq_online_settle_until(uuid,timestamptz)',
 $a$next_at:=LEAST(next_at,day_end);$a$,
 $b$next_at:=LEAST(next_at,day_end);
  IF cursor_at<public.rpc_kq_game_clock_cutover() THEN
   next_at:=LEAST(next_at,public.rpc_kq_game_clock_cutover());
  END IF;$b$);

-- Manual subscriptions start a new game month. The active paid period has
-- already been reconciled by the authoritative business entry point.
SELECT pg_temp.kq_clock_commerce_patch('public.kq_business_command(uuid,text,jsonb)',
 $a$shop_created_at=now(),shop_paid_until=now()+interval '120 hours'$a$,
 $b$shop_created_at=now(),shop_paid_until=public.kq_game_elapsed_deadline(now(),432000,public.rpc_kq_game_clock_cutover())$b$);
SELECT pg_temp.kq_clock_commerce_patch('public.kq_business_command(uuid,text,jsonb)',
 $a$SET shop_paid_until=now()+interval '120 hours'$a$,
 $b$SET shop_paid_until=public.kq_game_elapsed_deadline(now(),432000,public.rpc_kq_game_clock_cutover())$b$);
SELECT pg_temp.kq_clock_commerce_patch('public.kq_work_inner_online_command(uuid,text,jsonb,uuid)',
 $a$GREATEST(COALESCE(shop_paid_until,now()),now()+interval '120 hours')$a$,
 $b$GREATEST(COALESCE(shop_paid_until,now()),public.kq_game_elapsed_deadline(now(),432000,public.rpc_kq_game_clock_cutover()))$b$);
COMMIT;
