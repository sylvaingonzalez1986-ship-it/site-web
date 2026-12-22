BEGIN;
SET LOCAL lock_timeout='5s';

-- Reuse the sale command's authoritative storage projection. A jury score is an
-- historical observation, not the current condition of loose stock.
-- Preserve the existing request replay, per-user lock, catalogue, reservation,
-- quota, payment and permissions. Fail closed if the prior definition changed.
DO $$
DECLARE
 definition TEXT := pg_get_functiondef('public.rpc_kq_sell_with_prospected_shop(uuid,jsonb,uuid)'::regprocedure);
 anchor TEXT := $old$JOIN public.kq_market_lots l ON l.flower_id=s.flower_id AND l.owner_id=s.user_id
  WHERE s.id=q.stock_id AND s.user_id=p_user_id AND s.route='raw' AND l.jury_score>=minimum_quality$old$;
 replacement TEXT := $new$JOIN public.kq_market_lots l ON l.flower_id=s.flower_id AND l.owner_id=s.user_id
  JOIN public.kq_storage_lots storage ON storage.flower_id=s.flower_id AND storage.user_id=s.user_id
  WHERE s.id=q.stock_id AND s.user_id=p_user_id AND s.route='raw'
   AND (public.kq_storage_condition(storage.state,l.jury_score,now())->>'conditionScore')::NUMERIC>=minimum_quality$new$;
BEGIN
 IF strpos(definition,anchor)=0 THEN
  RAISE EXCEPTION 'named_shop_current_quality_anchor_missing';
 END IF;
 EXECUTE replace(definition,anchor,replacement);
END $$;

REVOKE ALL ON FUNCTION public.rpc_kq_sell_with_prospected_shop(UUID,JSONB,UUID) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_sell_with_prospected_shop(UUID,JSONB,UUID) TO service_role;
COMMIT;
