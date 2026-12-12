BEGIN;
SET LOCAL lock_timeout='5s';
-- Existing matches (including pending ones) keep v1. New matches use v2.
ALTER TABLE public.kq_lot_league_matches ADD COLUMN tie_version smallint NOT NULL DEFAULT 1 CHECK (tie_version IN (1,2));
ALTER TABLE public.kq_lot_league_matches ALTER COLUMN tie_version SET DEFAULT 2;

CREATE OR REPLACE FUNCTION public.rpc_kq_lot_league_pending(p_limit INTEGER) RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 WITH next AS (
  SELECT season_code,flower_a,flower_b,tie_version FROM public.kq_lot_league_matches
  WHERE decided_at IS NULL ORDER BY queued_at,season_code,flower_a,flower_b
  LIMIT greatest(1,least(coalesce(p_limit,100),150))
 )
 SELECT COALESCE(jsonb_agg(jsonb_build_object('season',next.season_code,'tieVersion',next.tie_version,
   'a',jsonb_build_object('id',a.flower_id,'variety',a.variety,'stats',a.stats,'rulesVersion',a.rules_version),
   'b',jsonb_build_object('id',b.flower_id,'variety',b.variety,'stats',b.stats,'rulesVersion',b.rules_version))), '[]'::JSONB)
 FROM next JOIN public.kq_lot_league_entries a ON a.flower_id=next.flower_a
 JOIN public.kq_lot_league_entries b ON b.flower_id=next.flower_b;
$$;

CREATE OR REPLACE FUNCTION public.rpc_kq_lot_league_write(p_results JSONB) RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE updated INTEGER;
BEGIN
 IF jsonb_typeof(p_results) IS DISTINCT FROM 'array' OR jsonb_array_length(p_results)>150 THEN
  RAISE EXCEPTION 'invalid_league_results';
 END IF;
 UPDATE public.kq_lot_league_matches m SET winner=r.winner,rounds=r.rounds,decided_at=now()
 FROM jsonb_to_recordset(p_results) AS r("tieVersion" INTEGER,season TEXT,a UUID,b UUID,winner UUID,rounds JSONB)
 WHERE m.season_code=r.season AND m.flower_a=r.a AND m.flower_b=r.b AND m.decided_at IS NULL
  AND coalesce(r."tieVersion",1)=m.tie_version
  AND r.winner IN (m.flower_a,m.flower_b)
  AND (SELECT count(*) FROM jsonb_array_elements(CASE WHEN jsonb_typeof(r.rounds)='array' THEN r.rounds ELSE '[]'::JSONB END) x WHERE x->>'winner' IN ('player','opponent'))=3
  AND (SELECT count(*) FROM jsonb_array_elements(CASE WHEN jsonb_typeof(r.rounds)='array' THEN r.rounds ELSE '[]'::JSONB END) x
       WHERE x->>'winner'=CASE WHEN r.winner=m.flower_a THEN 'player' ELSE 'opponent' END)>=2;
 GET DIAGNOSTICS updated=ROW_COUNT;
 RETURN updated;
END $$;

CREATE OR REPLACE FUNCTION public.rpc_kq_lot_league_ranking(p_user UUID,p_season TEXT DEFAULT NULL) RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 WITH chosen AS (
  SELECT season_code,status FROM public.kq_seasons
  WHERE (p_season IS NULL AND status='active') OR (season_code=p_season AND status IN ('active','closed'))
 ), upcoming AS (
  -- A forecast only: not enrolled and never included in the rank. Keep the
  -- admission filters of rpc_kq_lot_league_freeze, including strict cutoff.
  SELECT f.id,f.variety_name,
    (ready.eligible_at AT TIME ZONE 'Europe/Paris' - interval '21 hours')::date + 1 AS evening
  FROM public.kq_flowers f
  JOIN public.kq_storage_lots s ON s.flower_id=f.id
  LEFT JOIN public.kq_staff_trim_lots t ON t.flower_id=f.id
  CROSS JOIN LATERAL (
    SELECT GREATEST((s.state->>'readyAt')::TIMESTAMPTZ, t.completed_at) AS eligible_at
  ) ready
  JOIN LATERAL (
    SELECT k.season_code
    FROM public.kq_seasons k
    WHERE k.status IN ('active','closed') AND k.activated_at IS NOT NULL
      AND GREATEST((s.state->>'readyAt')::TIMESTAMPTZ,t.completed_at)>=COALESCE(k.starts_at,k.activated_at)
      AND GREATEST((s.state->>'readyAt')::TIMESTAMPTZ,t.completed_at)<LEAST(
          COALESCE(k.ends_at,'infinity'::TIMESTAMPTZ), COALESCE(k.closed_at,'infinity'::TIMESTAMPTZ))
    ORDER BY COALESCE(k.starts_at,k.activated_at) DESC,k.season_code
    LIMIT 1
  ) season ON true
  JOIN chosen c ON c.season_code=season.season_code
  WHERE f.owner_id=p_user AND COALESCE((s.state->>'preJury')::BOOLEAN,false)
    AND (t.flower_id IS NULL OR t.completed_at IS NOT NULL)
    AND ready.eligible_at >= (SELECT enabled_from FROM public.kq_lot_league_settings WHERE singleton) AND ready.eligible_at <= now()
    AND NOT EXISTS (SELECT 1 FROM public.kq_lot_league_evenings e
      WHERE e.paris_day=(ready.eligible_at AT TIME ZONE 'Europe/Paris' - interval '21 hours')::date + 1)
    AND (SELECT count(*) FROM jsonb_each(f.battle_stats) stat
         WHERE stat.key IN ('appearance','aroma','vigor','mastery','regularity')
           AND CASE WHEN jsonb_typeof(stat.value)='number' THEN (stat.value::TEXT)::NUMERIC BETWEEN 0 AND 99 ELSE false END)=5
    AND NOT EXISTS(SELECT 1 FROM public.kq_lot_league_entries e WHERE e.flower_id=f.id)
 ), edges AS (
  SELECT m.flower_a id,m.winner,m.decided_at FROM public.kq_lot_league_matches m JOIN chosen USING(season_code)
  UNION ALL
  SELECT m.flower_b id,m.winner,m.decided_at FROM public.kq_lot_league_matches m JOIN chosen USING(season_code)
 ), scores AS (
  SELECT e.flower_id id,e.variety,e.paris_day,e.owner_id=p_user mine,
   count(x.decided_at)::INTEGER played,count(*) FILTER(WHERE x.winner=e.flower_id)::INTEGER wins,
   count(x.id) FILTER(WHERE x.decided_at IS NULL)::INTEGER pending
  FROM public.kq_lot_league_entries e JOIN chosen USING(season_code) LEFT JOIN edges x ON x.id=e.flower_id
  GROUP BY e.flower_id,e.variety,e.owner_id,e.paris_day
 ), ranked AS (
  SELECT *,rank() OVER(ORDER BY wins DESC,COALESCE(wins::NUMERIC/NULLIF(played,0),0) DESC) place
  FROM scores
 ), visible AS (
  SELECT * FROM (SELECT * FROM ranked ORDER BY place,id LIMIT 30) leaders
  UNION SELECT * FROM ranked WHERE mine
 )
 SELECT jsonb_build_object('season',(SELECT season_code FROM chosen),'status',(SELECT status FROM chosen),
  'upcoming',(SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'lot',left(id::TEXT,8),'variety',variety_name,'day',evening,
    'due',(evening + time '21:00') AT TIME ZONE 'Europe/Paris' <= now()) ORDER BY evening,id),'[]'::jsonb) FROM upcoming),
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
       'closedDay',CASE WHEN visible.mine AND EXISTS(
         SELECT 1 FROM public.kq_lot_league_evenings e WHERE e.paris_day=visible.paris_day
       ) THEN visible.paris_day END,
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
REVOKE ALL ON FUNCTION public.rpc_kq_lot_league_pending(INTEGER), public.rpc_kq_lot_league_write(JSONB),
 public.rpc_kq_lot_league_ranking(UUID,TEXT) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_lot_league_pending(INTEGER), public.rpc_kq_lot_league_write(JSONB),
 public.rpc_kq_lot_league_ranking(UUID,TEXT) TO service_role;
COMMIT;
