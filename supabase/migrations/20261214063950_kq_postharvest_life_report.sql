BEGIN;

-- Keep the existing observation RPC. Its response remains an observation:
-- an active preview account and an identified acquisition are both required.
CREATE OR REPLACE FUNCTION public.rpc_kq_postharvest_service_read(p_user_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 WITH moment AS (SELECT public.kq_room_life_now() AS tick),
 observed AS (
  SELECT w.state, m.tick, public.kq_postharvest_service_at(p_user_id,w.state,m.tick) AS report
  FROM public.kq_warehouse_layouts w CROSS JOIN moment m
  WHERE w.user_id=p_user_id
 )
 SELECT report || jsonb_build_object('failedDryerCodes',public.kq_dryer_failed_codes(p_user_id,state,tick)) ||
  CASE WHEN jsonb_typeof(report->'assets')='object' THEN jsonb_build_object('assets',(
   SELECT coalesce(jsonb_object_agg(a.key,a.value || CASE WHEN life.limit_seconds IS NULL THEN '{}'::jsonb
    ELSE jsonb_build_object('failed',life.failed_at IS NOT NULL AND life.failed_at<=observed.tick,
      'seconds',floor(life.seconds_used),'usableSeconds',life.limit_seconds) END),'{}'::jsonb)
   FROM jsonb_each(report->'assets') a
   LEFT JOIN LATERAL public.kq_postharvest_life(p_user_id,(a.value->>'assetId')::uuid,observed.tick) life ON true
  )) ELSE '{}'::jsonb END
 FROM observed WHERE report IS NOT NULL
$$;
REVOKE ALL ON FUNCTION public.rpc_kq_postharvest_service_read(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_postharvest_service_read(uuid) TO service_role;
COMMIT;
