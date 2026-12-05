BEGIN;

-- Separate competition ledger. No writes to inventory, legacy duels, sales,
-- profiles or rewards. Enable the scheduler only after reviewing the migration.
CREATE TABLE public.kq_lot_league_settings (
 singleton BOOLEAN PRIMARY KEY DEFAULT true CHECK (singleton),
 enabled_from TIMESTAMPTZ NOT NULL
);
INSERT INTO public.kq_lot_league_settings(enabled_from) VALUES (now());

CREATE TABLE public.kq_lot_league_entries (
 flower_id UUID PRIMARY KEY REFERENCES public.kq_flowers(id) ON DELETE CASCADE,
 season_code TEXT NOT NULL REFERENCES public.kq_seasons(season_code) ON DELETE RESTRICT,
 owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 variety TEXT NOT NULL,
 ready_at TIMESTAMPTZ NOT NULL,
 joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 rules_version SMALLINT NOT NULL CHECK (rules_version IN (2,3)),
 stats JSONB NOT NULL CHECK (jsonb_typeof(stats)='object'),
 UNIQUE(season_code,flower_id)
);
CREATE INDEX kq_lot_league_entries_season ON public.kq_lot_league_entries(season_code,owner_id,flower_id);

CREATE TABLE public.kq_lot_league_matches (
 season_code TEXT NOT NULL,
 flower_a UUID NOT NULL,
 flower_b UUID NOT NULL,
 queued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 winner UUID,
 rounds JSONB,
 decided_at TIMESTAMPTZ,
 PRIMARY KEY(season_code,flower_a,flower_b),
 FOREIGN KEY (season_code,flower_a) REFERENCES public.kq_lot_league_entries(season_code,flower_id) ON DELETE CASCADE,
 FOREIGN KEY (season_code,flower_b) REFERENCES public.kq_lot_league_entries(season_code,flower_id) ON DELETE CASCADE,
 CHECK(flower_a<flower_b),
 CHECK(winner IS NULL OR winner IN (flower_a,flower_b)),
 CHECK((decided_at IS NULL AND winner IS NULL AND rounds IS NULL) OR
       (decided_at IS NOT NULL AND winner IS NOT NULL AND jsonb_typeof(rounds)='array' AND jsonb_array_length(rounds)=3))
);
CREATE INDEX kq_lot_league_pending ON public.kq_lot_league_matches(queued_at,season_code,flower_a,flower_b) WHERE decided_at IS NULL;
CREATE INDEX kq_lot_league_by_b ON public.kq_lot_league_matches(season_code,flower_b);
ALTER TABLE public.kq_lot_league_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kq_lot_league_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kq_lot_league_matches ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_lot_league_settings, public.kq_lot_league_entries, public.kq_lot_league_matches FROM PUBLIC,anon,authenticated,service_role;

-- Admission uses the real time the lot became ready, so a cron run crossing
-- the season boundary does not move the lot into the next season.
CREATE FUNCTION public.rpc_kq_lot_league_admit(p_limit INTEGER) RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE candidate RECORD; cutoff TIMESTAMPTZ; frozen JSONB; exposure_at TIMESTAMPTZ; delta NUMERIC; joined INTEGER:=0;
BEGIN
 IF NOT pg_try_advisory_xact_lock(3831762109::BIGINT) THEN RETURN 0; END IF;
 SELECT enabled_from INTO cutoff FROM public.kq_lot_league_settings WHERE singleton;
 FOR candidate IN
  SELECT f.id,f.owner_id,f.variety_name,f.rules_version,f.battle_stats,s.state,
    GREATEST((s.state->>'readyAt')::TIMESTAMPTZ, t.completed_at) AS eligible_at,season.season_code
  FROM public.kq_flowers f
  JOIN public.kq_storage_lots s ON s.flower_id=f.id
  LEFT JOIN public.kq_staff_trim_lots t ON t.flower_id=f.id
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
  WHERE COALESCE((s.state->>'preJury')::BOOLEAN,false)
    AND (t.flower_id IS NULL OR t.completed_at IS NOT NULL)
    AND GREATEST((s.state->>'readyAt')::TIMESTAMPTZ,t.completed_at) BETWEEN cutoff AND now()
    AND (SELECT count(*) FROM jsonb_each(f.battle_stats) stat
         WHERE stat.key IN ('appearance','aroma','vigor','mastery','regularity')
           AND CASE WHEN jsonb_typeof(stat.value)='number' THEN (stat.value::TEXT)::NUMERIC BETWEEN 0 AND 99 ELSE false END)=5
    AND NOT EXISTS(SELECT 1 FROM public.kq_lot_league_entries e WHERE e.flower_id=f.id)
  ORDER BY eligible_at,f.id LIMIT greatest(1,least(coalesce(p_limit,10),20))
 LOOP
  IF candidate.state ? 'juryApplied' THEN
   frozen:=candidate.state->'juryApplied'->'stats';
  ELSE
   -- Respect already recorded conditioning; an old clock never undoes exposure.
   exposure_at:=GREATEST(candidate.eligible_at,(candidate.state->>'lastSettledAt')::TIMESTAMPTZ);
   delta:=(public.kq_storage_condition(public.kq_storage_settle(candidate.state,exposure_at),
              (candidate.state->'baseline'->>'juryScore')::NUMERIC,exposure_at)->>'qualityDelta')::NUMERIC;
   SELECT jsonb_object_agg(key,CASE WHEN key IN ('appearance','aroma','vigor','mastery','regularity','cannabinoids')
     AND jsonb_typeof(value)='number' THEN to_jsonb(GREATEST(0,LEAST(99,round(value::TEXT::NUMERIC+delta*10)))) ELSE value END)
     INTO frozen FROM jsonb_each(candidate.battle_stats);
  END IF;
  IF frozen IS NULL THEN CONTINUE; END IF;
  INSERT INTO public.kq_lot_league_entries(flower_id,season_code,owner_id,variety,ready_at,rules_version,stats)
   VALUES(candidate.id,candidate.season_code,candidate.owner_id,candidate.variety_name,candidate.eligible_at,
    CASE WHEN candidate.rules_version=3 THEN 3 ELSE 2 END,frozen)
   ON CONFLICT(flower_id) DO NOTHING;
  IF FOUND THEN
   joined:=joined+1;
   INSERT INTO public.kq_lot_league_matches(season_code,flower_a,flower_b)
   SELECT candidate.season_code,least(candidate.id,e.flower_id),greatest(candidate.id,e.flower_id)
   FROM public.kq_lot_league_entries e
   WHERE e.season_code=candidate.season_code AND e.owner_id<>candidate.owner_id
   ON CONFLICT DO NOTHING;
  END IF;
 END LOOP;
 RETURN joined;
END $$;

CREATE FUNCTION public.rpc_kq_lot_league_pending(p_limit INTEGER) RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 WITH next AS (
  SELECT season_code,flower_a,flower_b FROM public.kq_lot_league_matches
  WHERE decided_at IS NULL ORDER BY queued_at,season_code,flower_a,flower_b
  LIMIT greatest(1,least(coalesce(p_limit,100),150))
 )
 SELECT COALESCE(jsonb_agg(jsonb_build_object('season',next.season_code,
   'a',jsonb_build_object('id',a.flower_id,'variety',a.variety,'stats',a.stats,'rulesVersion',a.rules_version),
   'b',jsonb_build_object('id',b.flower_id,'variety',b.variety,'stats',b.stats,'rulesVersion',b.rules_version))), '[]'::JSONB)
 FROM next JOIN public.kq_lot_league_entries a ON a.flower_id=next.flower_a
 JOIN public.kq_lot_league_entries b ON b.flower_id=next.flower_b;
$$;

CREATE FUNCTION public.rpc_kq_lot_league_write(p_results JSONB) RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE updated INTEGER;
BEGIN
 IF jsonb_typeof(p_results) IS DISTINCT FROM 'array' OR jsonb_array_length(p_results)>150 THEN
  RAISE EXCEPTION 'invalid_league_results';
 END IF;
 UPDATE public.kq_lot_league_matches m SET winner=r.winner,rounds=r.rounds,decided_at=now()
 FROM jsonb_to_recordset(p_results) AS r(season TEXT,a UUID,b UUID,winner UUID,rounds JSONB)
 WHERE m.season_code=r.season AND m.flower_a=r.a AND m.flower_b=r.b AND m.decided_at IS NULL
  AND r.winner IN (m.flower_a,m.flower_b)
  AND (SELECT count(*) FROM jsonb_array_elements(CASE WHEN jsonb_typeof(r.rounds)='array' THEN r.rounds ELSE '[]'::JSONB END) x WHERE x->>'winner' IN ('player','opponent'))=3
  AND (SELECT count(*) FROM jsonb_array_elements(CASE WHEN jsonb_typeof(r.rounds)='array' THEN r.rounds ELSE '[]'::JSONB END) x
       WHERE x->>'winner'=CASE WHEN r.winner=m.flower_a THEN 'player' ELSE 'opponent' END)>=2;
 GET DIAGNOSTICS updated=ROW_COUNT;
 RETURN updated;
END $$;

CREATE FUNCTION public.rpc_kq_lot_league_ranking(p_user UUID,p_season TEXT DEFAULT NULL) RETURNS JSONB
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
       'variety',variety,'mine',mine,'played',played,'wins',wins,'losses',played-wins,'pending',pending)
       ORDER BY place,id),'[]'::JSONB) FROM visible));
$$;

REVOKE ALL ON FUNCTION public.rpc_kq_lot_league_admit(INTEGER), public.rpc_kq_lot_league_pending(INTEGER),
 public.rpc_kq_lot_league_write(JSONB),public.rpc_kq_lot_league_ranking(UUID,TEXT) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_lot_league_admit(INTEGER), public.rpc_kq_lot_league_pending(INTEGER),
 public.rpc_kq_lot_league_write(JSONB),public.rpc_kq_lot_league_ranking(UUID,TEXT) TO service_role;
COMMIT;
