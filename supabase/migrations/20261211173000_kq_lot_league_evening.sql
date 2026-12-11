BEGIN;

-- Separate the new nightly roster from all historic season-wide results.
ALTER TABLE public.kq_lot_league_entries ADD COLUMN paris_day DATE;
CREATE INDEX kq_lot_league_entries_evening ON public.kq_lot_league_entries(paris_day,season_code,owner_id)
 WHERE paris_day IS NOT NULL;

CREATE TABLE public.kq_lot_league_evenings (
 paris_day DATE PRIMARY KEY,
 frozen_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.kq_lot_league_evenings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_lot_league_evenings FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.rpc_kq_lot_league_freeze() RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE candidate RECORD; cutoff TIMESTAMPTZ; frozen JSONB; exposure_at TIMESTAMPTZ; delta NUMERIC; joined INTEGER:=0;
BEGIN
 IF NOT pg_try_advisory_xact_lock(3831762109::BIGINT) THEN RETURN 0; END IF;
 SELECT enabled_from INTO cutoff FROM public.kq_lot_league_settings WHERE singleton;
 FOR candidate IN
  SELECT f.id,f.owner_id,f.variety_name,f.rules_version,f.battle_stats,s.state,
    ready.eligible_at,season.season_code,
    ((ready.eligible_at AT TIME ZONE 'Europe/Paris' - interval '21 hours')::date + 1) AS evening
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
  WHERE COALESCE((s.state->>'preJury')::BOOLEAN,false)
    AND (t.flower_id IS NULL OR t.completed_at IS NOT NULL)
    AND ready.eligible_at >= cutoff
    AND ((ready.eligible_at AT TIME ZONE 'Europe/Paris' - interval '21 hours')::date + 1 + time '21:00')
         AT TIME ZONE 'Europe/Paris' <= now()
    AND NOT EXISTS (SELECT 1 FROM public.kq_lot_league_evenings e
      WHERE e.paris_day=(ready.eligible_at AT TIME ZONE 'Europe/Paris' - interval '21 hours')::date + 1)
    AND (SELECT count(*) FROM jsonb_each(f.battle_stats) stat
         WHERE stat.key IN ('appearance','aroma','vigor','mastery','regularity')
           AND CASE WHEN jsonb_typeof(stat.value)='number' THEN (stat.value::TEXT)::NUMERIC BETWEEN 0 AND 99 ELSE false END)=5
    AND NOT EXISTS(SELECT 1 FROM public.kq_lot_league_entries e WHERE e.flower_id=f.id)
  ORDER BY eligible_at,f.id
 LOOP
  IF candidate.state ? 'juryApplied' THEN
   frozen:=candidate.state->'juryApplied'->'stats';
  ELSE
   -- Respect already recorded conditioning; an old clock never undoes exposure.
   exposure_at:=GREATEST((candidate.evening+time '21:00') AT TIME ZONE 'Europe/Paris',(candidate.state->>'lastSettledAt')::TIMESTAMPTZ);
   delta:=(public.kq_storage_condition(public.kq_storage_settle(candidate.state,exposure_at),
              (candidate.state->'baseline'->>'juryScore')::NUMERIC,exposure_at)->>'qualityDelta')::NUMERIC;
   SELECT jsonb_object_agg(key,CASE WHEN key IN ('appearance','aroma','vigor','mastery','regularity','cannabinoids')
     AND jsonb_typeof(value)='number' THEN to_jsonb(GREATEST(0,LEAST(99,round(value::TEXT::NUMERIC+delta*10)))) ELSE value END)
     INTO frozen FROM jsonb_each(candidate.battle_stats);
  END IF;
  IF frozen IS NULL THEN CONTINUE; END IF;
  INSERT INTO public.kq_lot_league_entries(flower_id,season_code,owner_id,variety,ready_at,rules_version,stats,paris_day)
   VALUES(candidate.id,candidate.season_code,candidate.owner_id,candidate.variety_name,candidate.eligible_at,
    CASE WHEN candidate.rules_version=3 THEN 3 ELSE 2 END,frozen,candidate.evening)
   ON CONFLICT(flower_id) DO NOTHING;
  IF FOUND THEN
   joined:=joined+1;
   INSERT INTO public.kq_lot_league_matches(season_code,flower_a,flower_b)
   SELECT candidate.season_code,least(candidate.id,e.flower_id),greatest(candidate.id,e.flower_id)
   FROM public.kq_lot_league_entries e
   WHERE e.season_code=candidate.season_code AND e.paris_day=candidate.evening AND e.owner_id<>candidate.owner_id
   ON CONFLICT DO NOTHING;
  END IF;
 END LOOP;
 -- Close the current eligible evening even with zero entries. Catch-up may close older
 -- evenings that had entries too. The transaction prevents a partially frozen roster.
 INSERT INTO public.kq_lot_league_evenings(paris_day)
 SELECT e.paris_day FROM public.kq_lot_league_entries e WHERE e.paris_day IS NOT NULL
 UNION
 SELECT (now() AT TIME ZONE 'Europe/Paris' - interval '21 hours')::date
 ON CONFLICT DO NOTHING;
 RETURN joined;
END $$;

REVOKE ALL ON FUNCTION public.rpc_kq_lot_league_freeze() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_lot_league_freeze() TO service_role;

COMMIT;
