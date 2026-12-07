BEGIN;

-- Presentation only: keep admission, scoring and owner/ranking scope unchanged.
-- No opponent identifier is added to the response.
CREATE OR REPLACE FUNCTION public.rpc_kq_lot_league_ranking(p_user UUID,p_season TEXT DEFAULT NULL) RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 WITH chosen AS (
  SELECT season_code,status FROM public.kq_seasons
  WHERE (p_season IS NULL AND status='active') OR (season_code=p_season AND status IN ('active','closed'))
 ), edges AS (
  SELECT m.flower_a id,m.winner,m.decided_at FROM public.kq_lot_league_matches m JOIN chosen USING(season_code)
  UNION ALL
  SELECT m.flower_b id,m.winner,m.decided_at FROM public.kq_lot_league_matches m JOIN chosen USING(season_code)
 ), scores AS (
  SELECT e.flower_id id,e.variety,e.owner_id=p_user mine,
   count(x.decided_at)::INTEGER played,count(*) FILTER(WHERE x.winner=e.flower_id)::INTEGER wins,
   count(x.id) FILTER(WHERE x.decided_at IS NULL)::INTEGER pending
  FROM public.kq_lot_league_entries e JOIN chosen USING(season_code) LEFT JOIN edges x ON x.id=e.flower_id
  GROUP BY e.flower_id,e.variety,e.owner_id
 ), ranked AS (
  SELECT *,rank() OVER(ORDER BY wins DESC,COALESCE(wins::NUMERIC/NULLIF(played,0),0) DESC) place
  FROM scores
 ), visible AS (
  SELECT * FROM (SELECT * FROM ranked ORDER BY place,id LIMIT 30) leaders
  UNION SELECT * FROM ranked WHERE mine
 )
 SELECT jsonb_build_object('season',(SELECT season_code FROM chosen),'status',(SELECT status FROM chosen),
  'lots',(SELECT count(*) FROM scores),
  'pending',(SELECT COALESCE(sum(pending),0)/2 FROM scores),
  'seasons',(SELECT COALESCE(jsonb_agg(jsonb_build_object('code',s.season_code,'status',s.status)
                  ORDER BY s.activated_at DESC,s.season_code DESC),'[]'::JSONB)
             FROM (SELECT season_code,status,activated_at FROM public.kq_seasons k
                   WHERE status='active' OR (status='closed' AND EXISTS(
                     SELECT 1 FROM public.kq_lot_league_entries e WHERE e.season_code=k.season_code))
                   ORDER BY activated_at DESC NULLS LAST,season_code DESC LIMIT 20) s),
  'rows',(SELECT COALESCE(jsonb_agg(jsonb_build_object('rank',place,'lot',left(id::TEXT,8),
       'variety',variety,'mine',mine,'played',played,'wins',wins,'losses',played-wins,'pending',pending,
       'lastResult',CASE WHEN visible.mine THEN (
         SELECT jsonb_build_object('outcome',CASE WHEN last_edge.winner=visible.id THEN 'win' ELSE 'loss' END,
                                   'at',last_edge.decided_at)
         FROM (
           SELECT m.winner,m.decided_at,m.flower_b AS opponent
           FROM public.kq_lot_league_matches m JOIN chosen USING(season_code)
           WHERE m.flower_a=visible.id AND m.decided_at IS NOT NULL
           UNION ALL
           SELECT m.winner,m.decided_at,m.flower_a AS opponent
           FROM public.kq_lot_league_matches m JOIN chosen USING(season_code)
           WHERE m.flower_b=visible.id AND m.decided_at IS NOT NULL
         ) last_edge
         ORDER BY last_edge.decided_at DESC,last_edge.opponent
         LIMIT 1
       ) ELSE NULL END)
       ORDER BY place,id),'[]'::JSONB) FROM visible));
$$;

-- Explicitly preserve the service-only execution policy.
REVOKE ALL ON FUNCTION public.rpc_kq_lot_league_ranking(UUID,TEXT) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_lot_league_ranking(UUID,TEXT) TO service_role;
COMMIT;
