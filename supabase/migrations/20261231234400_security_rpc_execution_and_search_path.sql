BEGIN;

-- Supabase Security Advisor: 22 explicitly identified privileged functions
-- inherited API-role execution. The application invokes them using the server
-- service client, never with an anonymous or customer JWT. Preserve existing
-- server execution and trigger bindings; no function body, table or data change.
REVOKE EXECUTE ON FUNCTION
  public.arena_snapshot_order_item_product(),
  public.contest_review_terpene_guesses_guard(),
  public.contest_review_votes_guard(),
  public.lottery_seed_bonus_pool_for_cycle(bigint),
  public.lottery_start_next_cycle(boolean),
  public.rpc_admin_grant_lottery_tickets(uuid, integer, text, text),
  public.rpc_apply_order_loyalty_bonus(text),
  public.rpc_apply_referral_reward_on_paid_order(text, integer, integer),
  public.rpc_begin_webhook_event(text, text, text),
  public.rpc_bind_referral_code(uuid, text),
  public.rpc_burn_lottery_reward_line(uuid, uuid),
  public.rpc_complete_checkout_attempt(uuid, uuid, text, text, text),
  public.rpc_complete_webhook_event(text, text, text),
  public.rpc_consume_lottery_reward_claims_for_order(text),
  public.rpc_create_order(jsonb, jsonb, jsonb),
  public.rpc_fail_webhook_event(text, text, text, text),
  public.rpc_issue_invoice(text),
  public.rpc_mint_lottery_tickets(uuid, text, numeric, integer),
  public.rpc_purchase_lottery_packs_with_points(uuid, integer, integer, integer),
  public.rpc_rate_limit_hit(text, integer, integer),
  public.rpc_release_lottery_reward_claims_for_order(text),
  public.rpc_reserve_lottery_reward_claim(uuid, uuid, text, integer)
FROM PUBLIC, anon, authenticated;

-- Every function already grants service_role EXECUTE in production. Keep that
-- permission explicit for later clean database installs, without broad grants.
GRANT EXECUTE ON FUNCTION
  public.arena_snapshot_order_item_product(),
  public.contest_review_terpene_guesses_guard(),
  public.contest_review_votes_guard(),
  public.lottery_seed_bonus_pool_for_cycle(bigint),
  public.lottery_start_next_cycle(boolean),
  public.rpc_admin_grant_lottery_tickets(uuid, integer, text, text),
  public.rpc_apply_order_loyalty_bonus(text),
  public.rpc_apply_referral_reward_on_paid_order(text, integer, integer),
  public.rpc_begin_webhook_event(text, text, text),
  public.rpc_bind_referral_code(uuid, text),
  public.rpc_burn_lottery_reward_line(uuid, uuid),
  public.rpc_complete_checkout_attempt(uuid, uuid, text, text, text),
  public.rpc_complete_webhook_event(text, text, text),
  public.rpc_consume_lottery_reward_claims_for_order(text),
  public.rpc_create_order(jsonb, jsonb, jsonb),
  public.rpc_fail_webhook_event(text, text, text, text),
  public.rpc_issue_invoice(text),
  public.rpc_mint_lottery_tickets(uuid, text, numeric, integer),
  public.rpc_purchase_lottery_packs_with_points(uuid, integer, integer, integer),
  public.rpc_rate_limit_hit(text, integer, integer),
  public.rpc_release_lottery_reward_claims_for_order(text),
  public.rpc_reserve_lottery_reward_claim(uuid, uuid, text, integer)
TO service_role;

-- Advisor also identifies 11 mutable search paths, including both overloads of
-- the random helper. All application relations/routines and the extension's
-- random bytes are schema-qualified; only built-ins resolve implicitly. Place
-- pg_temp last so that a caller cannot shadow built-ins through a temporary
-- schema. The functions' bodies and existing invoker/definer modes stay intact.
ALTER FUNCTION public.arena_customer_reward_rate_from_dice(numeric) SET search_path = pg_catalog, pg_temp;
ALTER FUNCTION public.lottery_build_reward_snapshot(uuid) SET search_path = pg_catalog, pg_temp;
ALTER FUNCTION public.lottery_create_reward_claim(uuid, uuid, uuid, uuid) SET search_path = pg_catalog, pg_temp;
ALTER FUNCTION public.lottery_generate_claim_code() SET search_path = pg_catalog, pg_temp;
ALTER FUNCTION public.lottery_get_next_reward_rule(uuid, public.lottery_sticker_rarity) SET search_path = pg_catalog, pg_temp;
ALTER FUNCTION public.lottery_materialize_reward_line(uuid, public.lottery_sticker_rarity) SET search_path = pg_catalog, pg_temp;
ALTER FUNCTION public.lottery_release_expired_claim_reservations(uuid) SET search_path = pg_catalog, pg_temp;
ALTER FUNCTION public.lottery_secure_random_int(integer) SET search_path = pg_catalog, pg_temp;
ALTER FUNCTION public.lottery_secure_random_int(integer, integer) SET search_path = pg_catalog, pg_temp;
ALTER FUNCTION public.lottery_touch_updated_at() SET search_path = pg_catalog, pg_temp;
ALTER FUNCTION public.touch_lottery_bonus_updated_at() SET search_path = pg_catalog, pg_temp;

COMMIT;
