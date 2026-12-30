BEGIN;
SET LOCAL lock_timeout='5s';
-- Read-only dashboard evidence. An evaluated lot is never another jury task;
-- its remaining raw stock becomes available to Commerce even before a market
-- lot is materialized. Existing historical verdicts and sale rules stay intact.
CREATE OR REPLACE FUNCTION public.rpc_kq_jury_readiness(p_user_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 WITH pending AS (
  SELECT f.id,s.flower_id,s.state,t.flower_id AS trim_id,t.completed_at,
    public.kq_storage_remaining(f.id) AS remaining_units
  FROM public.kq_flowers f LEFT JOIN public.kq_storage_lots s ON s.flower_id=f.id AND s.user_id=p_user_id
  LEFT JOIN public.kq_staff_trim_lots t ON t.flower_id=f.id
  WHERE f.owner_id=p_user_id AND f.status::text='available'
    AND NOT EXISTS(SELECT 1 FROM public.kq_random_battle_queue q WHERE q.flower_id=f.id)
    AND NOT EXISTS(SELECT 1 FROM public.kq_individual_jury_receipts j WHERE j.flower_id=f.id)
 ), ready_individual AS (
  SELECT j.flower_id, NOT EXISTS(SELECT 1 FROM public.kq_market_lots m WHERE m.flower_id=j.flower_id) AS unpersisted
  FROM public.kq_individual_jury_receipts j WHERE j.owner_id=p_user_id
    AND public.kq_storage_remaining(j.flower_id)>0
    AND NOT EXISTS(SELECT 1 FROM public.kq_market_lots m WHERE m.flower_id=j.flower_id AND m.status::text<>'ready')
 )
 SELECT jsonb_build_object(
 'availableFlowerCount',(SELECT count(*) FROM pending p WHERE (p.state->>'readyAt')::timestamptz<=now()
    AND (p.trim_id IS NULL OR p.completed_at IS NOT NULL)
    AND (p.state->>'preJury')='true' AND p.remaining_units>0
    AND p.remaining_units=(SELECT COALESCE(sum((a->>'storedUnits')::integer),0) FROM jsonb_array_elements(COALESCE(p.state->'capacity'->'allocations','[]'::jsonb)) a)),
 'curingFlowerCount',(SELECT count(*) FROM pending p WHERE p.flower_id IS NULL OR (p.state->>'readyAt')::timestamptz>now()),
 'trimFlowerCount',(SELECT count(*) FROM pending p WHERE p.trim_id IS NOT NULL AND p.completed_at IS NULL),
 'individualReadyFlowerIds',(SELECT COALESCE(jsonb_agg(flower_id ORDER BY flower_id),'[]'::jsonb) FROM ready_individual),
 'individualUnpersistedCount',(SELECT count(*) FROM ready_individual WHERE unpersisted));
$$;
REVOKE ALL ON FUNCTION public.rpc_kq_jury_readiness(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_jury_readiness(uuid) TO service_role;
COMMIT;
