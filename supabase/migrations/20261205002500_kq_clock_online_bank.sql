BEGIN;
SET LOCAL lock_timeout='5s';

-- The website's offline simulation visits an explicit historical cursor.
-- Use the same amount, lock order and receipt keys as the direct collector.
CREATE OR REPLACE FUNCTION public.kq_online_bank_at(p_user UUID,p_until TIMESTAMPTZ) RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE loan public.kq_bank_loans%ROWTYPE; cash BIGINT; elapsed INTEGER; due INTEGER; collected INTEGER;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.kq_bank_loans WHERE user_id=p_user AND paid_at IS NULL) THEN RETURN 0; END IF;
 SELECT cash_cents INTO cash FROM public.kq_equipment_wallets WHERE user_id=p_user FOR UPDATE;
 SELECT * INTO loan FROM public.kq_bank_loans WHERE user_id=p_user AND paid_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RETURN 0; END IF;
 elapsed:=LEAST(7,GREATEST(0,floor(public.kq_game_elapsed_seconds(loan.accepted_at,p_until,CASE WHEN loan.installment_hours=120 THEN public.rpc_kq_game_clock_cutover() END)/(loan.installment_hours*3600))))::INTEGER;
 due:=GREATEST(0,(loan.total_cents::BIGINT*elapsed/7)::INTEGER-loan.paid_cents);
 collected:=LEAST(due,cash)::INTEGER;
 IF collected>0 THEN
  PERFORM public.kq_treasury_initialize(p_user);
  UPDATE public.kq_bank_loans SET paid_cents=paid_cents+collected,
   paid_at=CASE WHEN paid_cents+collected=total_cents THEN p_until ELSE NULL END WHERE id=loan.id;
  UPDATE public.kq_equipment_wallets SET cash_cents=cash_cents-collected,updated_at=p_until WHERE user_id=p_user;
  UPDATE public.kq_commerce_accounts SET revision=revision+1 WHERE user_id=p_user;
  PERFORM public.kq_treasury_pair(p_user,'loan-repayment','loan-auto:'||loan.id||':'||(loan.paid_cents+collected),p_until,
   'loan_payable','suspense',collected,'Échéance du prêt bancaire');
 END IF;
 RETURN collected;
END $$;

CREATE OR REPLACE FUNCTION public.kq_online_next_bank_event(p_user UUID,p_at TIMESTAMPTZ) RETURNS TIMESTAMPTZ
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT min(public.kq_game_elapsed_deadline(loan.accepted_at,next.index*loan.installment_hours*3600,cadence.cutover))
 FROM public.kq_bank_loans loan
 CROSS JOIN LATERAL (SELECT CASE WHEN loan.installment_hours=120 THEN public.rpc_kq_game_clock_cutover() END cutover) cadence
 CROSS JOIN LATERAL (SELECT floor(public.kq_game_elapsed_seconds(loan.accepted_at,p_at,cadence.cutover)/(loan.installment_hours*3600))+1 index) next
 WHERE loan.user_id=p_user AND loan.paid_at IS NULL AND next.index<=7
$$;
REVOKE ALL ON FUNCTION public.kq_online_bank_at(UUID,TIMESTAMPTZ),public.kq_online_next_bank_event(UUID,TIMESTAMPTZ)
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
