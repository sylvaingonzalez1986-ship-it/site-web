BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='120s';
-- A closed daily card championship compares every distinct registered human
-- against each other. Only server-submitted entries with a closed Paris day
-- are counted, not practice, Loïc, partial turns, or upcoming results.
CREATE OR REPLACE FUNCTION public.kq_pot_card_encounters(p_season_code text)
RETURNS TABLE(user_id uuid, encounters bigint) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 WITH season AS (SELECT COALESCE(starts_at,activated_at,created_at) AS from_at,
    LEAST(statement_timestamp(),ends_at,closed_at) AS until_at FROM public.kq_seasons WHERE season_code=p_season_code),
 closed_entries AS MATERIALIZED (
   SELECT a.owner_id,a.day FROM public.kq_v8_attempts a CROSS JOIN season s
   WHERE a.submitted_at IS NOT NULL AND a.entry IS NOT NULL
      AND a.submitted_at < ((a.day+time '21:00') AT TIME ZONE 'Europe/Paris')
      AND ((a.day+time '21:00') AT TIME ZONE 'Europe/Paris')>=s.from_at
      AND ((a.day+time '21:00') AT TIME ZONE 'Europe/Paris')<s.until_at
 ), day_counts AS (SELECT day,count(*)-1 AS encounters FROM closed_entries GROUP BY day)
 SELECT e.owner_id,sum(d.encounters)::bigint FROM closed_entries e JOIN day_counts d USING(day) GROUP BY e.owner_id;
$$;
REVOKE ALL ON FUNCTION public.kq_pot_card_encounters(text) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.rpc_kq_pot_qualification_progress(p_season_code text,p_user uuid)
RETURNS bigint LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 SELECT COALESCE((SELECT wins+losses FROM public.kq_rank_profiles WHERE season_code=p_season_code AND user_id=p_user),0)
   + COALESCE((SELECT encounters FROM public.kq_pot_card_encounters(p_season_code) WHERE user_id=p_user),0);
$$;
REVOKE ALL ON FUNCTION public.rpc_kq_pot_qualification_progress(text,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_pot_qualification_progress(text,uuid) TO service_role;

-- Keep the score formula untouched. Extend only the participation evidence and
-- admit qualified zero scores in active seasons. Cached historical snapshots
-- are returned as-is; frozen/settled reward data never changes.
DO $guard$
DECLARE body text:=pg_get_functiondef('public.rpc_kq_get_arena_leaderboard(text,boolean)'::regprocedure); anchor text;
BEGIN
 IF strpos(body,'kq_pot_card_encounters')=0 THEN
  anchor:='), candidates AS (';
  IF strpos(body,anchor)=0 THEN RAISE EXCEPTION 'kq_pot_candidates_anchor'; END IF;
  body:=replace(body,anchor,'), card_encounters AS MATERIALIZED (SELECT * FROM public.kq_pot_card_encounters(p_season_code)), candidates AS (');
  anchor:='SELECT user_id FROM discoveries UNION SELECT user_id FROM human_points';
  IF strpos(body,anchor)=0 THEN RAISE EXCEPTION 'kq_pot_candidates_union_anchor'; END IF;
  body:=replace(body,anchor,anchor||' UNION SELECT user_id FROM card_encounters');
  anchor:='COALESCE(human.losses, 0) AS losses,';
  IF strpos(body,anchor)=0 THEN RAISE EXCEPTION 'kq_pot_score_anchor'; END IF;
  body:=replace(body,anchor,anchor||' COALESCE(human.wins,0)+COALESCE(human.losses,0)+COALESCE(cards.encounters,0) AS qualifying_matches,');
  anchor:='LEFT JOIN human_points human ON human.user_id = candidate.user_id';
  IF strpos(body,anchor)=0 THEN RAISE EXCEPTION 'kq_pot_join_anchor'; END IF;
  body:=replace(body,anchor,anchor||' LEFT JOIN card_encounters cards ON cards.user_id=candidate.user_id');
  anchor:='FROM scores WHERE notebook_score + placard_score + business_score > 0';
  IF strpos(body,anchor)=0 THEN RAISE EXCEPTION 'kq_pot_zero_anchor'; END IF;
  body:=replace(body,anchor,anchor||' OR flower_count>0 OR qualifying_matches>=COALESCE((SELECT min_human_battles FROM public.arena_customer_reward_seasons WHERE season_code=p_season_code AND status=''active''),3)');
  anchor:='''rating'', rating, ''wins'', wins, ''losses'', losses';
  IF strpos(body,anchor)=0 THEN RAISE EXCEPTION 'kq_pot_json_anchor'; END IF;
  body:=replace(body,anchor,anchor||', ''qualifyingMatches'', qualifying_matches');
  EXECUTE body;
 END IF;
END $guard$;
-- Invalidate only the transient cache for active seasons, never historic
-- standings or reward snapshots. The next normal refresh regenerates it.
UPDATE public.kq_arena_leaderboard_snapshots snap SET generated_at='epoch'
 WHERE EXISTS(SELECT 1 FROM public.kq_seasons s WHERE s.season_code=snap.season_code AND s.status='active')
 AND NOT EXISTS(SELECT 1 FROM public.arena_customer_reward_seasons r WHERE r.season_code=snap.season_code AND r.status IN ('frozen','settled'));
DO $guard$
DECLARE body text; anchor text;
BEGIN
 body:=pg_get_functiondef('public.kq_arena_reward_current_standings(text)'::regprocedure);
 IF strpos(body,'qualifyingMatches')=0 THEN
  anchor:='''rankingFormulaVersion'',snapshot.formula_version) ORDER BY ord';
  IF strpos(body,anchor)=0 THEN RAISE EXCEPTION 'kq_pot_freeze_anchor'; END IF;
  EXECUTE replace(body,anchor,'''rankingFormulaVersion'',snapshot.formula_version) || CASE WHEN entry ? ''qualifyingMatches'' THEN jsonb_build_object(''qualifyingMatches'',entry->''qualifyingMatches'') ELSE ''{}''::jsonb END ORDER BY ord');
 END IF;
 body:=pg_get_functiondef('public.kq_arena_reward_plan_v3(jsonb,numeric,integer)'::regprocedure);
 IF strpos(body,'qualifyingMatches')=0 THEN
  anchor:='(item->>''wins'')::INTEGER+(item->>''losses'')::INTEGER>=p_min_battles';
  IF strpos(body,anchor)=0 THEN RAISE EXCEPTION 'kq_pot_plan_anchor'; END IF;
  -- Allocation payload stays byte-compatible (qualifying evidence remains in
  -- the immutable standings). Award history retains original wins/losses.
  EXECUTE replace(body,anchor,'COALESCE((item->>''qualifyingMatches'')::integer,(item->>''wins'')::integer+(item->>''losses'')::integer)>=p_min_battles');
 END IF;
 body:=pg_get_functiondef('public.kq_arena_settle_customer_rewards_v3(text,jsonb,jsonb,text,integer,boolean)'::regprocedure);
 IF strpos(body,'qualifyingMatches')=0 THEN
  anchor:='(standing->>''wins'')::INTEGER+(standing->>''losses'')::INTEGER>=v_season.min_human_battles';
  IF strpos(body,anchor)=0 THEN RAISE EXCEPTION 'kq_pot_settle_anchor'; END IF;
  EXECUTE replace(body,anchor,'COALESCE((standing->>''qualifyingMatches'')::integer,(standing->>''wins'')::integer+(standing->>''losses'')::integer)>=v_season.min_human_battles');
 END IF;
END $guard$;
COMMIT;
