BEGIN;
SET LOCAL lock_timeout = '5s';

-- Work allowance uses the continuous game ordinal, not a rescaled history.
-- With no cutover row this is identical to the existing production function.
CREATE OR REPLACE FUNCTION public.kq_player_work_day(p_user UUID,p_at TIMESTAMPTZ DEFAULT now()) RETURNS INTEGER
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT (floor(public.kq_game_elapsed_seconds(
   COALESCE(c.business_started_at,w.created_at),COALESCE(p_at,COALESCE(c.business_started_at,w.created_at)),
   public.rpc_kq_game_clock_cutover())/14400)+1)::INTEGER
 FROM public.kq_equipment_wallets w LEFT JOIN public.kq_commerce_accounts c USING(user_id)
 WHERE w.user_id=p_user;
$$;
REVOKE ALL ON FUNCTION public.kq_player_work_day(UUID,TIMESTAMPTZ) FROM PUBLIC,anon,authenticated,service_role;

-- Every server snapshot and receipt sees the same policy within its transaction.
-- Keep JSON byte-compatible while no policy is active or scheduled.
ALTER FUNCTION public.kq_staff_snapshot(UUID) RENAME TO kq_staff_snapshot_before_game_clock;
REVOKE ALL ON FUNCTION public.kq_staff_snapshot_before_game_clock(UUID) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.kq_staff_snapshot(p_user UUID) RETURNS JSONB
LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 WITH snapshot AS MATERIALIZED (
  SELECT public.kq_staff_snapshot_before_game_clock(p_user) AS payload,
         public.rpc_kq_game_clock_cutover() AS cutover
 )
 SELECT CASE WHEN cutover IS NULL THEN payload
     ELSE jsonb_set(payload,'{context,gameClockCutoverAt}',to_jsonb(cutover),true) END
 FROM snapshot
$$;
REVOKE ALL ON FUNCTION public.kq_staff_snapshot(UUID) FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
