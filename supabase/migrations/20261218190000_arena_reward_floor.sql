BEGIN;
SET LOCAL lock_timeout = '5s';

-- Keep the funding version (eligible sales, carry and delivery), dates and
-- previously frozen rights intact. This flag follows a season through freeze.
ALTER TABLE public.arena_customer_reward_seasons ADD COLUMN guaranteed_base BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE public.arena_customer_reward_seasons s SET guaranteed_base = TRUE
WHERE status IN ('planned','active') AND standings_snapshot IS NULL
  AND NOT EXISTS (SELECT 1 FROM public.arena_customer_reward_grants g WHERE g.season_code=s.season_code)
  AND NOT EXISTS (SELECT 1 FROM public.arena_customer_reward_draws d WHERE d.season_code=s.season_code);
ALTER TABLE public.arena_customer_reward_seasons ALTER COLUMN guaranteed_base SET DEFAULT TRUE;

-- Both prize systems must quote, validate and settle the very same amount.
-- The 100 g already in v3 is counted once. Adjustments stay in the ledger.
CREATE FUNCTION public.kq_arena_reward_budget(p_season_code TEXT)
RETURNS JSONB LANGUAGE sql STABLE SET search_path = public AS $$
  WITH inputs AS (
    SELECT s.guaranteed_base,
      CASE WHEN s.guaranteed_base THEN 100 ELSE COALESCE((f->>'baseGrams')::numeric,0) END AS base,
      COALESCE((f->>'carryInGrams')::numeric,0) AS carry,
      COALESCE((SELECT SUM(contribution_grams) FROM public.arena_customer_reward_weeks WHERE season_code=p_season_code),0) AS sales,
      COALESCE((SELECT SUM(grams) FROM public.arena_customer_reward_adjustments WHERE season_code=p_season_code),0) AS adjustments,
      (s.prize_settlement->>'poolGrams')::numeric AS settled
    FROM public.arena_customer_reward_seasons s
    LEFT JOIN LATERAL public.kq_arena_customer_prize_funding(s.season_code) AS funding(f) ON TRUE
    WHERE s.season_code=p_season_code
  ), budget AS (
    SELECT *,base+carry+sales+adjustments AS subtotal,
      CASE WHEN guaranteed_base THEN 100 ELSE 0 END AS minimum FROM inputs
  )
  SELECT jsonb_build_object('poolGrams',COALESCE(settled,GREATEST(minimum,subtotal))) ||
    CASE WHEN guaranteed_base AND (settled IS NULL OR settled=GREATEST(minimum,subtotal))
      THEN jsonb_build_object('guaranteedBaseGrams',base,'carryInGrams',carry,
        'seasonSalesGrams',sales,'adjustmentGrams',adjustments,'floorSupplementGrams',GREATEST(0,minimum-subtotal))
      ELSE '{}'::jsonb END
  FROM budget
$$;
REVOKE ALL ON FUNCTION public.kq_arena_reward_budget(TEXT) FROM PUBLIC, anon, authenticated, service_role;

-- Change only the budget expression in each historical guard. Abort atomically
-- on schema drift. CREATE OR REPLACE preserves the RPCs' existing ACLs.
DO $$
DECLARE
  target RECORD;
  body TEXT;
  signature CONSTANT TEXT := '(text,jsonb,jsonb,text,integer,boolean)';
  amount CONSTANT TEXT := '(public.kq_arena_reward_budget(p_season_code)->>''poolGrams'')::numeric';
BEGIN
  FOR target IN SELECT * FROM (VALUES
    ('rpc_arena_refresh_customer_reward_pool(text,boolean)', '''poolGrams'', CASE WHEN v_new_rules', '''currentWeekGrams'',', ''),
    ('rpc_arena_settle_customer_rewards'||signature, 'SELECT GREATEST(0, (funding->>', 'INTO pool;', 'SELECT '||amount||' '),
    ('kq_arena_settle_customer_rewards_pre_prizes_v3'||signature, 'SELECT GREATEST(0,COALESCE((SELECT SUM(contribution_grams)', 'INTO pool;', 'SELECT '||amount||' '),
    ('kq_arena_settle_customer_rewards_v3'||signature, 'SELECT floor(GREATEST(0,', 'INTO v_available_grams;', 'SELECT floor('||amount||')::integer '),
    ('kq_arena_settle_customer_rewards_legacy'||signature, 'SELECT floor(GREATEST(0,', 'INTO v_available_grams;', 'SELECT floor('||amount||')::integer ')
  ) AS guards(fn,head,tail,replacement) LOOP
    body := pg_get_functiondef(('public.'||target.fn)::regprocedure);
    IF strpos(body,target.head)=0 OR strpos(body,target.tail)<=strpos(body,target.head) OR
      array_length(string_to_array(body,target.head),1)<>2 OR array_length(string_to_array(body,target.tail),1)<>2
    THEN RAISE EXCEPTION 'arena_reward_budget_guard_changed: %',target.fn; END IF;
    body := left(body,strpos(body,target.head)-1)||target.replacement||substr(body,strpos(body,target.tail));
    IF target.fn LIKE 'rpc_arena_refresh%' THEN
      IF strpos(body,'RETURN jsonb_build_object(')=0 THEN RAISE EXCEPTION 'arena_reward_refresh_changed'; END IF;
      body := replace(body,'RETURN jsonb_build_object(','RETURN public.kq_arena_reward_budget(p_season_code) || jsonb_build_object(');
    END IF;
    EXECUTE body;
  END LOOP;
END;
$$;
COMMIT;
