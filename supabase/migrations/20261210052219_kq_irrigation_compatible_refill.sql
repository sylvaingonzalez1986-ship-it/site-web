BEGIN;

-- Called after a confirmed refill, under the existing equipment lock.
-- Keep blocked programs enabled, but do not schedule an attempt with the wrong
-- liquid, an unprepared target, or insufficient volume. Retain valid deadlines.
CREATE OR REPLACE FUNCTION public.kq_irrigation_refresh(p_user uuid,p_station text,p_at timestamptz) RETURNS void
LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$
 WITH needs AS MATERIALIZED (
  SELECT zone_id,area FROM public.kq_warehouse_care_needs(p_user,p_at)
 ), readiness AS MATERIALIZED (
  SELECT l.zone_id,CASE WHEN n.area IS NULL THEN 'Aucune culture active dans la zone.'
   ELSE public.kq_irrigation_pass_reason(w.state,l,t,l.program_kind,n.area) END AS issue
  FROM public.kq_warehouse_irrigation_links l
  JOIN public.kq_warehouse_layouts w ON w.user_id=l.user_id
  LEFT JOIN public.kq_warehouse_irrigation_tanks t ON t.user_id=l.user_id AND t.station_id=l.station_id
  LEFT JOIN needs n ON n.zone_id=l.zone_id
  WHERE l.user_id=p_user AND l.station_id=p_station AND l.connected AND l.program_kind IS NOT NULL
 )
 UPDATE public.kq_warehouse_irrigation_links l SET
  next_at=CASE WHEN r.issue IS NULL THEN coalesce(l.next_at,p_at+interval '30 seconds') END,
  block_reason=r.issue
 FROM readiness r
 WHERE l.user_id=p_user AND l.station_id=p_station AND l.zone_id=r.zone_id
  AND (l.block_reason IS DISTINCT FROM r.issue
   OR (l.next_at IS NULL AND r.issue IS NULL)
   OR (l.next_at IS NOT NULL AND r.issue IS NOT NULL));
$$;

COMMIT;
