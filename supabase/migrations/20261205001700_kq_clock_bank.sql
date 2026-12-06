BEGIN;

-- Reuse the locked, cumulative collector: do not update outstanding balances at cutover.
CREATE OR REPLACE FUNCTION public.kq_bank_settle(p_user UUID) RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE loan public.kq_bank_loans%ROWTYPE; cash BIGINT; elapsed INTEGER; due INTEGER; collected INTEGER;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.kq_bank_loans WHERE user_id=p_user AND paid_at IS NULL) THEN RETURN 0; END IF;
 SELECT cash_cents INTO cash FROM public.kq_equipment_wallets WHERE user_id=p_user FOR UPDATE;
 SELECT * INTO loan FROM public.kq_bank_loans WHERE user_id=p_user AND paid_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RETURN 0; END IF;
 elapsed:=LEAST(7,GREATEST(0,floor(public.kq_game_elapsed_seconds(loan.accepted_at,now(),CASE WHEN loan.installment_hours=120 THEN public.rpc_kq_game_clock_cutover() END)/(loan.installment_hours*3600))))::INTEGER;
 due:=GREATEST(0,(loan.total_cents::BIGINT*elapsed/7)::INTEGER-loan.paid_cents);
 collected:=LEAST(due,cash)::INTEGER;
 IF collected>0 THEN
  PERFORM public.kq_treasury_initialize(p_user);
  UPDATE public.kq_bank_loans SET paid_cents=paid_cents+collected,
   paid_at=CASE WHEN paid_cents+collected=total_cents THEN now() ELSE NULL END WHERE id=loan.id;
  UPDATE public.kq_equipment_wallets SET cash_cents=cash_cents-collected,updated_at=now() WHERE user_id=p_user;
  UPDATE public.kq_commerce_accounts SET revision=revision+1 WHERE user_id=p_user;
  PERFORM public.kq_treasury_pair(p_user,'loan-repayment','loan-auto:'||loan.id||':'||(loan.paid_cents+collected),now(),
   'loan_payable','suspense',collected,'Échéance du prêt bancaire');
 END IF;
 RETURN collected;
END $$;

-- Calendar deadlines are derived, not rewritten: settled receipts keep their own dates.
CREATE OR REPLACE FUNCTION public.kq_bank_loan_json(loan public.kq_bank_loans) RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 WITH cadence AS (
 SELECT CASE WHEN loan.installment_hours=120
    AND (loan.paid_at IS NULL OR loan.paid_at>public.rpc_kq_game_clock_cutover())
   THEN public.rpc_kq_game_clock_cutover() END AS cutover
 )
 SELECT jsonb_build_object('id',loan.id,'principalCents',loan.principal_cents,'rateBps',loan.rate_bps,
 'interestCents',loan.interest_cents,'totalCents',loan.total_cents,'paidCents',loan.paid_cents,
 'remainingCents',loan.total_cents-loan.paid_cents,'acceptedAt',loan.accepted_at,
 'dueAt',public.kq_game_elapsed_deadline(loan.accepted_at,7*loan.installment_hours*3600,cadence.cutover),'paidAt',loan.paid_at,'clockCutoverAt',cadence.cutover,
 'overdueCents',GREATEST(0,(loan.total_cents::BIGINT*LEAST(7,GREATEST(0,floor(public.kq_game_elapsed_seconds(loan.accepted_at,now(),cadence.cutover)/(loan.installment_hours*3600))))::INTEGER/7)::INTEGER-loan.paid_cents),
 'schedule',(SELECT jsonb_agg(jsonb_build_object('at',public.kq_game_elapsed_deadline(loan.accepted_at,installment*loan.installment_hours*3600,cadence.cutover),
   'amountCents',(loan.total_cents::BIGINT*installment/7)-(loan.total_cents::BIGINT*(installment-1)/7),
   'paidCents',GREATEST(0,LEAST(loan.total_cents::BIGINT*installment/7,loan.paid_cents)-loan.total_cents::BIGINT*(installment-1)/7)) ORDER BY installment) FROM generate_series(1,7) installment)) FROM cadence;
$$;

DO $$
DECLARE definition text; fragment text:='''termDays'',35,''expiresAt''';
BEGIN
 SELECT pg_get_functiondef('public.rpc_kq_bank(uuid,jsonb)'::regprocedure) INTO definition;
 IF (length(definition)-length(replace(definition,fragment,'')))<>length(fragment) THEN
  RAISE EXCEPTION 'bank_clock_contract_drift';
 END IF;
 EXECUTE replace(definition,fragment,
  '''termDays'',CASE WHEN public.rpc_kq_game_clock_cutover()<=now() THEN 35::numeric/3 ELSE 35 END,''expiresAt''');
END $$;

COMMIT;
