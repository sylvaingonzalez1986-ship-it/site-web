BEGIN;

ALTER TABLE public.kq_school_tournament_rooms
  ADD COLUMN qualification_plan JSONB,
  ADD COLUMN qualification_formats JSONB;

ALTER TABLE public.kq_school_tournament_replays
  ADD COLUMN qualification_scoring BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.kq_school_tournament_participants
  ADD COLUMN qualification_step INTEGER NOT NULL DEFAULT 0 CHECK (qualification_step BETWEEN 0 AND 4),
  ADD COLUMN qualification_lock TEXT CHECK (qualification_lock IN ('duo','carre','free')),
  ADD COLUMN qualification_results JSONB NOT NULL DEFAULT '[]'::JSONB
    CHECK (jsonb_typeof(qualification_results)='array' AND jsonb_array_length(qualification_results)<=2);

CREATE FUNCTION public.kq_school_qualification_normalize(value TEXT) RETURNS TEXT
LANGUAGE sql IMMUTABLE SET search_path=pg_catalog AS $$
  SELECT btrim(regexp_replace(btrim(regexp_replace(
    lower(translate(normalize(value,NFC), 'ÀÂÄÇÉÈÊËÎÏÔÖÙÛÜŸàâäçéèêëîïôöùûüÿ’', 'aaaceeeeiioouuuyaaaceeeeiioouuuy''')),
    U&'[\0009-\000D\0020\00A0\202F]+', ' ', 'g')), '[.!?]+$', ''));
$$;

CREATE FUNCTION public.kq_school_qualification_plan_valid(p_plan JSONB) RETURNS BOOLEAN
LANGUAGE plpgsql IMMUTABLE SET search_path=public AS $$
DECLARE pair JSONB; item JSONB; choice JSONB; correct_id TEXT; expected TEXT;
BEGIN
  IF jsonb_typeof(p_plan->'qualification') IS DISTINCT FROM 'array'
    OR jsonb_array_length(p_plan->'qualification')<>4
    OR p_plan->'qualificationFormats' IS DISTINCT FROM '{"duo":1,"carre":2,"free":5}'::JSONB THEN RETURN false; END IF;
  FOR pair IN SELECT value FROM jsonb_array_elements(p_plan->'qualification') LOOP
    IF jsonb_typeof(pair) IS DISTINCT FROM 'array' OR jsonb_array_length(pair)<>2 THEN RETURN false; END IF;
    FOR item IN SELECT value FROM jsonb_array_elements(pair) LOOP
      correct_id:=item->'answer'->>'correctOptionId';
      expected:=item->'answer'->>'answer';
      IF COALESCE(item->'question'->>'id','') !~ '^[a-z0-9-]{1,80}$'
        OR COALESCE(item->'question'->>'prompt','')=''
        OR COALESCE(item->'question'->>'theme','')=''
        OR COALESCE(item->'question'->>'bankRevision','')=''
        OR COALESCE(expected,'')=''
        OR COALESCE(item->'answer'->>'explanation','')=''
        OR COALESCE(item->'answer'->>'sourceUrl','') !~ '^https://'
        OR jsonb_typeof(item->'answer'->'acceptedAnswers') IS DISTINCT FROM 'array'
        OR NOT ((item->'answer'->'acceptedAnswers') ? public.kq_school_qualification_normalize(expected))
        OR jsonb_typeof(item->'options') IS DISTINCT FROM 'array' OR jsonb_array_length(item->'options')<>4
        OR (SELECT count(DISTINCT o->>'id') FROM jsonb_array_elements(item->'options') o)<>4
        OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(item->'options') o WHERE o->>'id'=correct_id AND o->>'text'=expected)
        OR jsonb_typeof(item->'duoIds') IS DISTINCT FROM 'array' OR jsonb_array_length(item->'duoIds')<>2
        OR NOT ((item->'duoIds') ? correct_id) THEN RETURN false; END IF;
      FOR choice IN SELECT value FROM jsonb_array_elements(item->'options') LOOP
        IF COALESCE(choice->>'id','') !~ '^[a-d]$' OR COALESCE(choice->>'text','')='' THEN RETURN false; END IF;
      END LOOP;
      IF (SELECT count(*) FROM jsonb_array_elements(item->'options') o WHERE (item->'duoIds') ? (o->>'id'))<>2 THEN RETURN false; END IF;
    END LOOP;
  END LOOP;
  RETURN (SELECT count(DISTINCT q->'question'->>'id')=8
    FROM jsonb_array_elements(p_plan->'qualification') p CROSS JOIN LATERAL jsonb_array_elements(p) q);
END $$;

CREATE FUNCTION public.kq_school_qualification_feedback(
  item JSONB, formula TEXT, submission TEXT, skipped BOOLEAN, correct BOOLEAN, points INTEGER
) RETURNS JSONB LANGUAGE sql IMMUTABLE SET search_path=pg_catalog AS $$
  SELECT jsonb_build_object('questionId', item->'question'->>'id', 'bankRevision', item->'question'->>'bankRevision',
    'format', formula, 'submitted', submission, 'skipped', skipped, 'correct', correct, 'points', points,
    'answer', item->'answer'->>'answer', 'explanation', item->'answer'->>'explanation',
    'sourceUrl', item->'answer'->>'sourceUrl');
$$;

-- A participant can inspect only their own current question and past verdicts.
CREATE FUNCTION public.kq_school_qualification_snapshot(
  r public.kq_school_tournament_rooms, p_user_id UUID
) RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.kq_school_tournament_participants%ROWTYPE; slot INTEGER; item JSONB; question JSONB;
  phase TEXT; formula TEXT;
BEGIN
  IF r.qualification_plan IS NULL THEN RETURN NULL; END IF;
  SELECT * INTO STRICT p FROM public.kq_school_tournament_participants WHERE room_id=r.id AND user_id=p_user_id;
  slot:=GREATEST(1,LEAST(p.qualification_step,2));
  IF p.qualification_step=0 THEN
    phase:='intro';
  ELSIF p.qualification_step<=2 THEN
    item:=r.qualification_plan->(p.seat-1)->(slot-1);
    IF jsonb_array_length(p.qualification_results)>=slot THEN
      phase:='reveal';
      formula:=p.qualification_results->(slot-1)->>'format';
    ELSIF p.qualification_lock IS NOT NULL THEN
      phase:='answer';
      formula:=p.qualification_lock;
    ELSE
      phase:='format';
    END IF;
    question:=jsonb_build_object('id',item->'question'->>'id','prompt',item->'question'->>'prompt',
      'theme',item->'question'->>'theme','bankRevision',item->'question'->>'bankRevision',
      'options',CASE WHEN phase IN ('answer','reveal') AND formula IN ('duo','carre') THEN
        (SELECT jsonb_agg(jsonb_build_object('id',o->>'id','text',o->>'text') ORDER BY ord)
          FROM jsonb_array_elements(item->'options') WITH ORDINALITY choices(o,ord)
          WHERE formula='carre' OR (item->'duoIds') ? (o->>'id')) ELSE '[]'::JSONB END);
  ELSE
    phase:=CASE WHEN r.status='question' AND r.stage=1 THEN 'waiting' ELSE 'summary' END;
  END IF;
  RETURN jsonb_build_object('phase',phase,'position',slot,
    'score',COALESCE((SELECT sum((a->>'points')::INTEGER) FROM jsonb_array_elements(p.qualification_results) a),0),
    'maxScore',2*(r.qualification_formats->>'free')::INTEGER, 'seats',3,
    'question',question,'format',formula,'results',p.qualification_results,'readyForNextRound',p.qualification_step=4,
    'qualified',CASE WHEN r.stage=1 AND r.status IN ('lobby','question','cancelled') THEN NULL
      ELSE p.eliminated_stage IS DISTINCT FROM 1 END);
END $$;

-- A replay recorded under the new scoring has two untimed slots.
-- Legacy rooms require actual timed performances at all three early slots.
CREATE FUNCTION public.kq_school_tournament_eligible_replays(p_room_id UUID)
RETURNS SETOF public.kq_school_tournament_replays LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT replay.* FROM public.kq_school_tournament_replays replay
  JOIN public.kq_school_tournament_rooms room ON room.id=p_room_id
  WHERE (room.edition_date IS NULL OR replay.edition_date=room.edition_date)
    AND (room.qualification_plan IS NOT NULL OR NOT replay.qualification_scoring)
    AND NOT EXISTS(SELECT 1 FROM public.kq_school_tournament_participants p WHERE p.room_id=p_room_id AND p.user_id=replay.user_id)
    AND NOT EXISTS(SELECT 1 FROM public.kq_school_tournament_championship c WHERE c.singleton AND c.user_id=replay.user_id);
$$;

CREATE OR REPLACE FUNCTION public.kq_school_tournament_available_replays(p_room_id UUID) RETURNS INTEGER
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT count(DISTINCT replay.user_id)::INTEGER FROM public.kq_school_tournament_eligible_replays(p_room_id) replay;
$$;

CREATE OR REPLACE FUNCTION public.kq_school_tournament_fill(p_room_id UUID,p_now TIMESTAMPTZ,p_with_bots BOOLEAN DEFAULT true) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.kq_school_tournament_rooms%ROWTYPE; seat_number INTEGER;
  replay_entry public.kq_school_tournament_replays%ROWTYPE; bot_entry public.kq_school_tournament_actors%ROWTYPE;
BEGIN
  SELECT * INTO STRICT r FROM public.kq_school_tournament_rooms WHERE id=p_room_id FOR UPDATE;
  IF r.status<>'lobby' THEN RETURN; END IF;
  PERFORM public.kq_school_tournament_refresh_replays(true);
  FOR replay_entry IN SELECT DISTINCT ON(replay.user_id) replay.* FROM public.kq_school_tournament_eligible_replays(r.id) replay
    ORDER BY replay.user_id,replay.recorded_at DESC,replay.id DESC LOOP
    SELECT candidate INTO seat_number FROM generate_series(1,4) candidate WHERE NOT EXISTS(
      SELECT 1 FROM public.kq_school_tournament_participants WHERE room_id=r.id AND seat=candidate) ORDER BY candidate LIMIT 1;
    EXIT WHEN seat_number IS NULL;
    INSERT INTO public.kq_school_tournament_actors(id,user_id) VALUES(replay_entry.user_id,replay_entry.user_id) ON CONFLICT(id) DO NOTHING;
    INSERT INTO public.kq_school_tournament_participants(room_id,user_id,seat,ready,is_replay,replay_id,last_seen_at)
      VALUES(r.id,replay_entry.user_id,seat_number,true,true,replay_entry.id,p_now);
  END LOOP;
  IF p_with_bots THEN
    FOR bot_entry IN SELECT * FROM public.kq_school_tournament_actors actor WHERE actor.is_bot
      AND NOT EXISTS(SELECT 1 FROM public.kq_school_tournament_participants p WHERE p.room_id=r.id AND p.user_id=actor.id)
      ORDER BY actor.id LOOP
      SELECT candidate INTO seat_number FROM generate_series(1,4) candidate WHERE NOT EXISTS(
        SELECT 1 FROM public.kq_school_tournament_participants WHERE room_id=r.id AND seat=candidate) ORDER BY candidate LIMIT 1;
      EXIT WHEN seat_number IS NULL;
      INSERT INTO public.kq_school_tournament_participants(room_id,user_id,seat,ready,is_bot,bot_performance,last_seen_at)
        VALUES(r.id,bot_entry.id,seat_number,true,true,public.kq_school_tournament_bot_performance(r.tie_seed,bot_entry.bot_code),p_now);
    END LOOP;
  END IF;
END $$;

-- Keep the 12-slot replay format. Slots 0 and 1 reproduce the first salve's
-- correctness, while slot 2 is reserved so established later slots stay aligned.
ALTER FUNCTION public.kq_school_tournament_finish(UUID,TEXT,TIMESTAMPTZ) RENAME TO kq_school_tournament_finish_legacy;
CREATE FUNCTION public.kq_school_tournament_finish(p_room_id UUID,p_reason TEXT,p_now TIMESTAMPTZ) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.kq_school_tournament_rooms%ROWTYPE;
BEGIN
  SELECT * INTO STRICT r FROM public.kq_school_tournament_rooms WHERE id=p_room_id FOR UPDATE;
  IF r.finished_at IS NOT NULL THEN RETURN; END IF;
  PERFORM public.kq_school_tournament_finish_legacy(p_room_id,p_reason,p_now);
  IF r.qualification_plan IS NOT NULL AND r.started_at IS NOT NULL THEN
    INSERT INTO public.kq_school_tournament_replays(user_id,source_kind,source_id,recorded_at,performance,edition_date,qualification_scoring)
    SELECT p.user_id,'tournament',r.id,max(a.answered_at),
      jsonb_build_array(
        jsonb_build_object('isCorrect',(p.qualification_results->0->>'correct')::BOOLEAN,'elapsedMs',0),
        jsonb_build_object('isCorrect',(p.qualification_results->1->>'correct')::BOOLEAN,'elapsedMs',0),
        jsonb_build_object('isCorrect',false,'elapsedMs',20000)
      ) || jsonb_agg(jsonb_build_object('isCorrect',a.correct,'elapsedMs',a.elapsed_ms) ORDER BY a.position),
      (public.kq_school_tournament_calendar(max(a.answered_at))->>'editionDate')::DATE,true
    FROM public.kq_school_tournament_participants p JOIN public.kq_school_tournament_answers a USING(room_id,user_id)
    WHERE p.room_id=r.id AND NOT p.is_replay AND NOT p.is_bot AND a.position>=3
      AND jsonb_array_length(p.qualification_results)=2 GROUP BY p.user_id,p.qualification_results HAVING count(*)=9
    ON CONFLICT(user_id,source_kind,source_id) DO NOTHING;
  END IF;
END $$;

ALTER FUNCTION public.kq_school_tournament_tick(UUID,TIMESTAMPTZ) RENAME TO kq_school_tournament_tick_legacy;
CREATE FUNCTION public.kq_school_tournament_tick(p_room_id UUID,p_now TIMESTAMPTZ) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.kq_school_tournament_rooms%ROWTYPE; loser UUID;
BEGIN
  SELECT * INTO r FROM public.kq_school_tournament_rooms WHERE id=p_room_id FOR UPDATE;
  IF NOT FOUND OR r.status IN ('complete','cancelled') THEN RETURN; END IF;
  IF r.qualification_plan IS NULL OR r.stage<>1 OR r.status='lobby' THEN
    PERFORM public.kq_school_tournament_tick_legacy(p_room_id,p_now);
    RETURN;
  END IF;
  IF NOT EXISTS(SELECT 1 FROM public.kq_school_tournament_participants WHERE room_id=r.id
    AND NOT is_replay AND NOT is_bot AND (is_active OR (r.status='stage_result' AND left_at IS NULL))) THEN
    PERFORM public.kq_school_tournament_finish(r.id,'no_active_players',p_now);
    RETURN;
  END IF;

  IF r.status='question' THEN
    IF p_now<r.opened_at THEN RETURN; END IF;
    -- Simulated seats use Carré and their preassigned correctness, never a
    -- human's answers or response time. Scores are settled after both turns.
    UPDATE public.kq_school_tournament_participants p SET qualification_step=3,qualification_results=sim.results,
      stage_score=sim.score,stage_correct=sim.correct
    FROM (
      SELECT participant.user_id, results.items AS results,results.score,results.correct
      FROM public.kq_school_tournament_participants participant
      LEFT JOIN public.kq_school_tournament_replays replay ON replay.id=participant.replay_id
      CROSS JOIN LATERAL (
        SELECT CASE WHEN participant.is_bot THEN participant.bot_performance ELSE replay.performance END AS performance
      ) recorded
      CROSS JOIN LATERAL (
        SELECT jsonb_agg(public.kq_school_qualification_feedback(item,'carre',choice->>'text',false,
          correct,CASE WHEN correct THEN (r.qualification_formats->>'carre')::INTEGER ELSE 0 END) ORDER BY i) items,
          (count(*) FILTER(WHERE correct))::INTEGER*(r.qualification_formats->>'carre')::INTEGER score,
          (count(*) FILTER(WHERE correct))::INTEGER correct
        FROM generate_series(0,1) i
        CROSS JOIN LATERAL (SELECT r.qualification_plan->(participant.seat-1)->i AS item) planned
        CROSS JOIN LATERAL (SELECT COALESCE((recorded.performance->i->>'isCorrect')::BOOLEAN,false) AS correct) outcome
        CROSS JOIN LATERAL (SELECT o AS choice FROM jsonb_array_elements(item->'options') o
          WHERE (o->>'id'=item->'answer'->>'correctOptionId')=correct ORDER BY o->>'id' LIMIT 1) answered
      ) results
      WHERE participant.room_id=r.id AND participant.is_active AND (participant.is_bot OR participant.is_replay)
        AND participant.qualification_step=0
    ) sim WHERE p.room_id=r.id AND p.user_id=sim.user_id;

    IF EXISTS(SELECT 1 FROM public.kq_school_tournament_participants WHERE room_id=r.id AND is_active
      AND jsonb_array_length(qualification_results)<2) THEN RETURN; END IF;

    IF (SELECT count(*) FROM public.kq_school_tournament_participants WHERE room_id=r.id AND is_active)>3 THEN
      SELECT user_id INTO loser FROM public.kq_school_tournament_participants WHERE room_id=r.id AND is_active
        ORDER BY stage_score ASC,stage_correct ASC,md5(r.tie_seed::TEXT||user_id::TEXT) DESC LIMIT 1;
      UPDATE public.kq_school_tournament_participants SET is_active=false,eliminated_stage=1 WHERE room_id=r.id AND user_id=loser;
    END IF;
    UPDATE public.kq_school_tournament_rooms SET status='stage_result',next_at=NULL WHERE id=r.id;
    RETURN;
  END IF;

  IF r.status<>'stage_result' THEN RETURN; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.kq_school_tournament_participants WHERE room_id=r.id AND is_active
    AND NOT is_replay AND NOT is_bot) THEN
    -- Keep the elimination board open until each remaining spectator has
    -- acknowledged their second verdict. A human may then leave the show.
    IF NOT EXISTS(SELECT 1 FROM public.kq_school_tournament_participants WHERE room_id=r.id
      AND NOT is_replay AND NOT is_bot AND left_at IS NULL AND qualification_step<3) THEN
      PERFORM public.kq_school_tournament_finish(r.id,'qualification_eliminated',p_now);
    END IF;
    RETURN;
  END IF;
  IF EXISTS(SELECT 1 FROM public.kq_school_tournament_participants WHERE room_id=r.id AND is_active
    AND NOT is_replay AND NOT is_bot AND qualification_step<4) THEN RETURN; END IF;

  UPDATE public.kq_school_tournament_rooms SET status='question',stage=2,position=3,
    opened_at=p_now+interval '3 seconds',closes_at=p_now+interval '23 seconds',next_at=NULL WHERE id=r.id;
  UPDATE public.kq_school_tournament_participants SET stage_score=0,stage_correct=0,stage_elapsed=0,stage_manual_answers=0
    WHERE room_id=r.id AND is_active;
END $$;

CREATE FUNCTION public.kq_school_qualification_command(
  r public.kq_school_tournament_rooms, member public.kq_school_tournament_participants, p_command JSONB, current_at TIMESTAMPTZ
) RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE action TEXT:=p_command->>'action'; step INTEGER:=member.qualification_step; item JSONB;
  formula TEXT:=member.qualification_lock; submission TEXT; skipped BOOLEAN:=action='qualification_skip';
  correct BOOLEAN; points INTEGER; prior JSONB; allowed JSONB;
BEGIN
  IF r.qualification_plan IS NULL OR member.left_at IS NOT NULL OR member.is_bot OR member.is_replay THEN
    RAISE EXCEPTION 'school_tournament_question_changed';
  END IF;
  IF action='qualification_next' AND step>1 AND EXISTS (
    SELECT 1 FROM jsonb_array_elements(member.qualification_results) WITH ORDINALITY recorded(value,ordinal)
    WHERE recorded.ordinal<step AND recorded.value->>'questionId'=p_command->>'questionId'
  ) THEN RETURN; END IF;
  IF action='qualification_continue' AND step=4 THEN RETURN; END IF;
  IF r.stage<>1 OR r.status NOT IN ('question','stage_result') THEN RAISE EXCEPTION 'school_tournament_question_changed'; END IF;
  IF action='qualification_start' THEN
    IF step>0 THEN RETURN; END IF;
    IF NOT member.is_active OR r.status<>'question' OR current_at<r.opened_at THEN RAISE EXCEPTION 'school_tournament_not_active'; END IF;
    UPDATE public.kq_school_tournament_participants SET qualification_step=1 WHERE room_id=r.id AND user_id=member.user_id;
    RETURN;
  END IF;
  IF action='qualification_continue' THEN
    IF r.status<>'stage_result' OR step<>3 OR NOT member.is_active THEN RAISE EXCEPTION 'school_tournament_not_active'; END IF;
    UPDATE public.kq_school_tournament_participants SET qualification_step=4 WHERE room_id=r.id AND user_id=member.user_id;
    RETURN;
  END IF;
  IF step<1 THEN RAISE EXCEPTION 'school_tournament_question_changed'; END IF;

  SELECT a INTO prior FROM jsonb_array_elements(member.qualification_results) a WHERE a->>'questionId'=p_command->>'questionId';
  IF action='qualification_next' AND step<=2
    AND member.qualification_results->(step-1)->>'questionId'=p_command->>'questionId' THEN
    UPDATE public.kq_school_tournament_participants SET qualification_step=step+1,qualification_lock=NULL
      WHERE room_id=r.id AND user_id=member.user_id;
    RETURN;
  END IF;
  IF prior IS NOT NULL THEN
    IF action='qualification_next' OR (action='qualification_lock' AND prior->>'format'=p_command->>'format') THEN RETURN; END IF;
    RAISE EXCEPTION 'school_tournament_answer_locked';
  END IF;
  IF NOT member.is_active OR r.status<>'question' OR step>2 THEN RAISE EXCEPTION 'school_tournament_not_active'; END IF;
  item:=r.qualification_plan->(member.seat-1)->(step-1);
  IF item->'question'->>'id' IS DISTINCT FROM p_command->>'questionId' THEN RAISE EXCEPTION 'school_tournament_question_changed'; END IF;
  IF action='qualification_lock' THEN
    IF formula IS NOT NULL AND formula IS DISTINCT FROM p_command->>'format' THEN RAISE EXCEPTION 'school_tournament_format_locked'; END IF;
    UPDATE public.kq_school_tournament_participants SET qualification_lock=p_command->>'format' WHERE room_id=r.id AND user_id=member.user_id;
    RETURN;
  END IF;
  IF action='qualification_next' THEN RAISE EXCEPTION 'school_tournament_question_changed'; END IF;
  IF formula IS NULL THEN RAISE EXCEPTION 'school_tournament_format_required'; END IF;
  IF skipped THEN
    correct:=false;
  ELSIF formula='free' AND jsonb_typeof(p_command->'text')='string' THEN
    submission:=p_command->>'text';
    IF length(submission)>160 OR public.kq_school_qualification_normalize(submission)='' THEN RAISE EXCEPTION 'school_tournament_invalid'; END IF;
    correct:=(item->'answer'->'acceptedAnswers') ? public.kq_school_qualification_normalize(submission);
  ELSIF formula IN ('duo','carre') AND jsonb_typeof(p_command->'optionId')='string' THEN
    SELECT o INTO allowed FROM jsonb_array_elements(item->'options') o
      WHERE o->>'id'=p_command->>'optionId' AND (formula='carre' OR (item->'duoIds') ? (o->>'id'));
    IF NOT FOUND THEN RAISE EXCEPTION 'school_tournament_invalid'; END IF;
    submission:=allowed->>'text';
    correct:=p_command->>'optionId'=item->'answer'->>'correctOptionId';
  ELSE
    RAISE EXCEPTION 'school_tournament_invalid';
  END IF;
  points:=CASE WHEN correct THEN (r.qualification_formats->>formula)::INTEGER ELSE 0 END;
  UPDATE public.kq_school_tournament_participants SET stage_score=stage_score+points,
    stage_correct=stage_correct+correct::INTEGER,
    qualification_results=qualification_results||public.kq_school_qualification_feedback(item,formula,submission,skipped,correct,points)
    WHERE room_id=r.id AND user_id=member.user_id;
END $$;

CREATE OR REPLACE FUNCTION public.kq_school_tournament_snapshot(p_user_id UUID,p_replayed BOOLEAN DEFAULT false) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE current_at TIMESTAMPTZ:=public.kq_school_tournament_now(); r public.kq_school_tournament_rooms%ROWTYPE; visible JSONB:=NULL; leaders JSONB; current_question JSONB; reveal JSONB:=NULL;
BEGIN
  -- Runs after an incoming answer has been handled with its pre-lock arrival
  -- timestamp, so weekly reconciliation cannot time out that queued answer.
  PERFORM public.kq_school_tournament_settle_weekly(current_at);
  SELECT room.* INTO r FROM public.kq_school_tournament_players p JOIN public.kq_school_tournament_rooms room ON room.id=p.room_id WHERE p.user_id=p_user_id;
  IF FOUND THEN
    current_question:=CASE WHEN r.status IN ('question','reveal') AND (r.qualification_plan IS NULL OR r.stage<>1) THEN r.plan->r.position->'question' ELSE NULL END;
    IF r.status='reveal' AND current_question IS NOT NULL THEN
      reveal:=jsonb_build_object('question',current_question,'correctOptionId',r.plan->r.position->'answer'->>'correctOptionId',
        'explanation',r.plan->r.position->'answer'->>'explanation','answers',COALESCE((SELECT jsonb_agg(jsonb_build_object(
          'userId',a.user_id,'optionId',a.option_id,'isCorrect',a.correct,'awardedPoints',a.points,'elapsedMs',a.elapsed_ms) ORDER BY p.seat)
          FROM public.kq_school_tournament_answers a JOIN public.kq_school_tournament_participants p USING(room_id,user_id)
          WHERE a.room_id=r.id AND a.position=r.position),'[]'::JSONB));
    END IF;
    visible:=jsonb_build_object('id',r.id,'status',r.status,'editionDate',r.edition_date,'autofillAt',r.autofill_at,'resultEditionDate',(SELECT edition_date FROM public.kq_school_tournament_weekly_results WHERE room_id=r.id),'stage',r.stage,'questionNumber',CASE WHEN r.status='lobby' THEN 0 ELSE r.position%3+1 END,
      'qualification',public.kq_school_qualification_snapshot(r,p_user_id),
      'availableReplays',CASE WHEN r.status='lobby' THEN public.kq_school_tournament_available_replays(r.id) ELSE 0 END,
      'players',COALESCE((SELECT jsonb_agg(public.kq_school_tournament_identity(p.user_id)||jsonb_build_object(
        'seat',p.seat,'ready',p.ready,'connected',NOT p.is_replay AND NOT p.is_bot AND p.left_at IS NULL AND p.last_seen_at>=current_at-interval '45 seconds',
        'isBot',p.is_bot,'botCode',(SELECT bot_code FROM public.kq_school_tournament_actors WHERE id=p.user_id),
        'isReplay',p.is_replay,'replayRecordedAt',(SELECT recorded_at FROM public.kq_school_tournament_replays WHERE id=p.replay_id),
        'isActive',p.is_active,'stageScore',p.stage_score,'score',p.score,'correctCount',p.stage_correct,'stageElapsedMs',p.stage_elapsed,
        'answered',EXISTS(SELECT 1 FROM public.kq_school_tournament_answers a WHERE a.room_id=r.id AND a.user_id=p.user_id AND a.position=r.position)) ORDER BY p.seat)
        FROM public.kq_school_tournament_participants p WHERE p.room_id=r.id),'[]'::JSONB),
      'question',current_question,'openedAt',r.opened_at,'closesAt',CASE WHEN r.qualification_plan IS NOT NULL AND r.stage=1 THEN NULL ELSE r.closes_at END,'nextAt',r.next_at,
      'ownAnswerId',(SELECT option_id FROM public.kq_school_tournament_answers WHERE room_id=r.id AND user_id=p_user_id AND position=r.position),
      'reveal',reveal,'championTarget',r.champion_target,'winnerId',r.finalist_id,
      'eliminatedIds',COALESCE((SELECT jsonb_agg(user_id ORDER BY eliminated_stage,seat) FROM public.kq_school_tournament_participants WHERE room_id=r.id AND NOT is_active),'[]'::JSONB),
      'titleWon',r.title_won,'reason',r.reason);
  END IF;
  SELECT COALESCE(jsonb_agg(public.kq_school_tournament_identity(x.user_id)||jsonb_build_object('rank',x.rank,'tournaments',x.tournaments,
    'finals',x.finals,'titles',x.titles,'bestScore',x.best_score) ORDER BY x.rank),'[]'::JSONB) INTO leaders FROM (
    SELECT *,row_number() OVER(ORDER BY titles DESC,finals DESC,best_score DESC,tournaments DESC,user_id) AS rank
      FROM public.kq_school_tournament_players WHERE tournaments>0 ORDER BY titles DESC,finals DESC,best_score DESC,tournaments DESC,user_id LIMIT 50) x;
  RETURN jsonb_build_object('version',1,'ownerId',p_user_id,'serverNow',current_at,'champion',public.kq_school_tournament_champion(),
    'leaderboard',leaders,'weeklyLeaderboard',public.kq_school_tournament_weekly_leaderboard(current_at),'room',visible,'event',public.kq_school_tournament_event(p_user_id,current_at),'replayed',p_replayed);
END $$;

CREATE OR REPLACE FUNCTION public.rpc_kq_school_tournament(p_user_id UUID,p_command JSONB DEFAULT NULL,p_plan JSONB DEFAULT NULL) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
  received_at TIMESTAMPTZ:=public.kq_school_tournament_now(); current_at TIMESTAMPTZ; calendar JSONB;
  player public.kq_school_tournament_players%ROWTYPE; r public.kq_school_tournament_rooms%ROWTYPE;
  member public.kq_school_tournament_participants%ROWTYPE; existing public.kq_school_tournament_answers%ROWTYPE;
  previous JSONB; action TEXT:=p_command->>'action'; key UUID; room_ref UUID; item JSONB; ordinal INTEGER;
  elapsed INTEGER; correct BOOLEAN; points INTEGER; seat_number INTEGER;
  qualification_command BOOLEAN:=COALESCE(action LIKE 'qualification_%',false);
  expected_fields TEXT[];
BEGIN
  IF p_user_id IS NULL THEN RAISE EXCEPTION 'school_tournament_invalid'; END IF;
  -- One short local transaction serializes matchmaking, room transitions and
  -- the single title. No network request runs while this lock is held.
  PERFORM pg_advisory_xact_lock(714203611140001::BIGINT);
  current_at:=public.kq_school_tournament_now();
  calendar:=public.kq_school_tournament_calendar(current_at);
  INSERT INTO public.kq_school_tournament_players(user_id) VALUES(p_user_id) ON CONFLICT DO NOTHING;
  INSERT INTO public.kq_school_tournament_actors(id,user_id) VALUES(p_user_id,p_user_id) ON CONFLICT(id) DO NOTHING;
  SELECT * INTO STRICT player FROM public.kq_school_tournament_players WHERE user_id=p_user_id FOR UPDATE;
  IF p_command IS NOT NULL THEN
    expected_fields:=CASE action
      WHEN 'join' THEN ARRAY['action','requestKey']
      WHEN 'ready' THEN ARRAY['action','requestKey','roomId','ready']
      WHEN 'leave' THEN ARRAY['action','requestKey','roomId']
      WHEN 'fill_replays' THEN ARRAY['action','requestKey','roomId']
      WHEN 'fill_opponents' THEN ARRAY['action','requestKey','roomId']
      WHEN 'qualification_start' THEN ARRAY['action','requestKey','roomId']
      WHEN 'qualification_continue' THEN ARRAY['action','requestKey','roomId']
      WHEN 'qualification_skip' THEN ARRAY['action','requestKey','roomId','questionId']
      WHEN 'qualification_next' THEN ARRAY['action','requestKey','roomId','questionId']
      WHEN 'qualification_lock' THEN ARRAY['action','requestKey','roomId','questionId','format']
      WHEN 'qualification_answer' THEN ARRAY['action','requestKey','roomId','questionId',
        CASE WHEN p_command ? 'text' THEN 'text' ELSE 'optionId' END]
      WHEN 'answer' THEN ARRAY['action','requestKey','roomId','questionId','optionId'] END;
    IF jsonb_typeof(p_command) IS DISTINCT FROM 'object' OR expected_fields IS NULL OR NOT (p_command ?& expected_fields)
      OR (p_command-expected_fields) <> '{}'::JSONB
      OR COALESCE(p_command->>'requestKey','') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      OR ('questionId'=ANY(expected_fields) AND COALESCE(p_command->>'questionId','') !~ '^[a-z0-9-]{1,80}$')
      OR (action='qualification_lock' AND COALESCE(p_command->>'format','') NOT IN ('duo','carre','free'))
    THEN RAISE EXCEPTION 'school_tournament_invalid'; END IF;
    key:=(p_command->>'requestKey')::UUID;
    IF action<>'join' AND COALESCE(p_command->>'roomId','') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN RAISE EXCEPTION 'school_tournament_invalid'; END IF;
    IF action='ready' AND jsonb_typeof(p_command->'ready') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'school_tournament_invalid'; END IF;
    IF action='answer' AND (COALESCE(p_command->>'questionId','') !~ '^[a-z0-9-]{1,80}$' OR COALESCE(p_command->>'optionId','') !~ '^[a-z0-9-]{1,80}$') THEN RAISE EXCEPTION 'school_tournament_invalid'; END IF;
    SELECT command INTO previous FROM public.kq_school_tournament_requests WHERE user_id=p_user_id AND request_key=key;
    IF FOUND AND previous IS DISTINCT FROM p_command THEN RAISE EXCEPTION 'school_tournament_request_mismatch'; END IF;
  END IF;
  IF player.room_id IS NOT NULL THEN
    -- Determine inactivity using the preceding heartbeat, before a late return
    -- can revive an eliminated finalist or reopen an expired question.
    PERFORM public.kq_school_tournament_tick(player.room_id,CASE WHEN action='answer' THEN received_at ELSE current_at END);
    SELECT * INTO STRICT player FROM public.kq_school_tournament_players WHERE user_id=p_user_id;
    UPDATE public.kq_school_tournament_participants SET last_seen_at=current_at WHERE room_id=player.room_id AND user_id=p_user_id AND left_at IS NULL;
    UPDATE public.kq_school_tournament_rooms SET last_activity_at=current_at WHERE id=player.room_id AND status NOT IN ('complete','cancelled');
  END IF;
  IF previous IS NOT NULL THEN RETURN public.kq_school_tournament_snapshot(p_user_id,true); END IF;
  IF p_command IS NULL THEN
    IF player.room_id IS NOT NULL THEN
      IF EXISTS(SELECT 1 FROM public.kq_school_tournament_rooms WHERE id=player.room_id AND status='lobby') THEN PERFORM public.kq_school_tournament_refresh_replays(); END IF;
      PERFORM public.kq_school_tournament_tick(player.room_id,current_at);
    END IF;
    RETURN public.kq_school_tournament_snapshot(p_user_id);
  END IF;
  IF action='join' THEN
    -- A missed ceremony may have replaced the previous incumbent. Reconcile
    -- before deciding whether this account would challenge its own chair.
    PERFORM public.kq_school_tournament_settle_weekly(current_at);
    IF EXISTS(SELECT 1 FROM public.kq_school_tournament_championship WHERE singleton AND user_id=p_user_id) THEN
      RAISE EXCEPTION 'school_tournament_already_champion';
    END IF;
    PERFORM public.kq_school_tournament_refresh_replays(true);
    IF player.room_id IS NOT NULL AND EXISTS(SELECT 1 FROM public.kq_school_tournament_rooms WHERE id=player.room_id AND status NOT IN ('complete','cancelled')) THEN
      -- Rejoining is recovery, never a second concurrent seat.
      INSERT INTO public.kq_school_tournament_requests VALUES(p_user_id,key,p_command);
      RETURN public.kq_school_tournament_snapshot(p_user_id,true);
    END IF;
    IF COALESCE(p_plan->>'contentVersion','') NOT IN ('2026-11-14.champion1','2026-11-27.qualification1')
      OR (p_plan->>'contentVersion'='2026-11-27.qualification1' AND NOT public.kq_school_qualification_plan_valid(p_plan)) OR jsonb_typeof(p_plan->'questions') IS DISTINCT FROM 'array'
      OR jsonb_array_length(p_plan->'questions')<>12 OR (SELECT count(DISTINCT e->'question'->>'id') FROM jsonb_array_elements(p_plan->'questions') e)<>12 THEN
      RAISE EXCEPTION 'school_tournament_invalid_plan'; END IF;
    FOR item,ordinal IN SELECT value,ordinality::INTEGER FROM jsonb_array_elements(p_plan->'questions') WITH ORDINALITY LOOP
      IF item->'question'->>'level' IS DISTINCT FROM (((ordinal-1)/3)+1)::TEXT
        OR jsonb_typeof(item->'question'->'prompt') IS DISTINCT FROM 'string'
        OR COALESCE(item->'question'->>'id','') !~ '^[a-z0-9-]{1,80}$'
        OR jsonb_typeof(item->'question'->'sources') IS DISTINCT FROM 'array'
        OR jsonb_typeof(item->'question'->'options') IS DISTINCT FROM 'array' OR jsonb_array_length(item->'question'->'options')<>4
        OR (SELECT count(DISTINCT o->>'id') FROM jsonb_array_elements(item->'question'->'options') o)<>4
        OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(item->'question'->'options') o WHERE o->>'id'=item->'answer'->>'correctOptionId')
        OR jsonb_typeof(item->'answer'->'explanation') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'school_tournament_invalid_plan'; END IF;
    END LOOP;
    -- Reap expired waiting rooms before selecting an available seat.
    FOR room_ref IN SELECT id FROM public.kq_school_tournament_rooms WHERE status='lobby' ORDER BY created_at LOOP
      PERFORM public.kq_school_tournament_tick(room_ref,current_at);
    END LOOP;
    SELECT room.* INTO r FROM public.kq_school_tournament_rooms room WHERE room.status='lobby' AND room.content_version=p_plan->>'contentVersion' AND room.edition_date=(calendar->>'editionDate')::DATE
      AND (SELECT count(*) FROM public.kq_school_tournament_participants WHERE room_id=room.id)<4 ORDER BY room.created_at LIMIT 1 FOR UPDATE;
    IF NOT FOUND THEN
      INSERT INTO public.kq_school_tournament_rooms(plan,content_version,edition_date,autofill_at,created_at,last_activity_at,qualification_plan,qualification_formats)
        VALUES(p_plan->'questions',p_plan->>'contentVersion',(calendar->>'editionDate')::DATE,current_at+interval '15 seconds',current_at,current_at,
          CASE WHEN p_plan->>'contentVersion'='2026-11-27.qualification1' THEN p_plan->'qualification' END,
          CASE WHEN p_plan->>'contentVersion'='2026-11-27.qualification1' THEN p_plan->'qualificationFormats' END) RETURNING * INTO r;
    END IF;
    SELECT candidate INTO seat_number FROM generate_series(1,4) candidate WHERE NOT EXISTS(
      SELECT 1 FROM public.kq_school_tournament_participants WHERE room_id=r.id AND seat=candidate) ORDER BY candidate LIMIT 1;
    IF seat_number IS NULL THEN RAISE EXCEPTION 'school_tournament_full'; END IF;
    INSERT INTO public.kq_school_tournament_participants(room_id,user_id,seat,last_seen_at,ready) VALUES(r.id,p_user_id,seat_number,current_at,true);
    UPDATE public.kq_school_tournament_players SET room_id=r.id WHERE user_id=p_user_id;
    UPDATE public.kq_school_tournament_rooms SET last_activity_at=current_at WHERE id=r.id;
    PERFORM public.kq_school_tournament_tick(r.id,current_at);
  ELSE
    IF player.room_id IS NULL OR player.room_id IS DISTINCT FROM (p_command->>'roomId')::UUID THEN RAISE EXCEPTION 'school_tournament_room_changed'; END IF;
    SELECT * INTO STRICT r FROM public.kq_school_tournament_rooms WHERE id=player.room_id FOR UPDATE;
    SELECT * INTO member FROM public.kq_school_tournament_participants WHERE room_id=r.id AND user_id=p_user_id;
    IF NOT FOUND OR member.is_replay OR member.is_bot THEN RAISE EXCEPTION 'school_tournament_not_active'; END IF;
    IF qualification_command THEN
      PERFORM public.kq_school_qualification_command(r,member,p_command,current_at);
      PERFORM public.kq_school_tournament_tick(r.id,current_at);
    ELSIF action='leave' THEN
      IF r.status='lobby' THEN
        DELETE FROM public.kq_school_tournament_participants WHERE room_id=r.id AND user_id=p_user_id;
        PERFORM public.kq_school_tournament_tick(r.id,current_at);
      ELSIF r.status NOT IN ('complete','cancelled') THEN
        UPDATE public.kq_school_tournament_participants SET is_active=false,left_at=current_at,ready=false,eliminated_stage=r.stage WHERE room_id=r.id AND user_id=p_user_id;
        PERFORM public.kq_school_tournament_tick(r.id,current_at);
      END IF;
      -- Leaving also ends spectator follow-up. Keep the historical participant
      -- for the old room's result, but release this account's current room.
      UPDATE public.kq_school_tournament_players SET room_id=NULL WHERE user_id=p_user_id;
    ELSIF action='ready' THEN
      IF r.status<>'lobby' THEN RAISE EXCEPTION 'school_tournament_room_changed'; END IF;
      IF r.edition_date IS NOT NULL AND NOT (p_command->>'ready')::BOOLEAN THEN RAISE EXCEPTION 'school_tournament_invalid'; END IF;
      UPDATE public.kq_school_tournament_participants SET ready=(p_command->>'ready')::BOOLEAN WHERE room_id=r.id AND user_id=p_user_id;
      IF (SELECT count(*) FROM public.kq_school_tournament_participants WHERE room_id=r.id AND ready AND (is_replay OR is_bot OR last_seen_at>=current_at-interval '45 seconds'))=4 THEN
        UPDATE public.kq_school_tournament_rooms SET status='question',started_at=current_at,opened_at=current_at+interval '3 seconds',closes_at=current_at+interval '23 seconds' WHERE id=r.id;
      END IF;
    ELSIF action IN ('fill_replays','fill_opponents') THEN
      IF r.status<>'lobby' THEN RAISE EXCEPTION 'school_tournament_room_changed'; END IF;
      IF NOT member.ready THEN RAISE EXCEPTION 'school_tournament_not_ready'; END IF;
      PERFORM public.kq_school_tournament_refresh_replays(true);
      IF action='fill_replays' AND public.kq_school_tournament_available_replays(r.id)=0 THEN RAISE EXCEPTION 'school_tournament_replays_unavailable'; END IF;
      PERFORM public.kq_school_tournament_fill(r.id,current_at,action='fill_opponents');
      PERFORM public.kq_school_tournament_tick(r.id,current_at);
    ELSE
      IF r.qualification_plan IS NOT NULL AND r.stage=1 THEN RAISE EXCEPTION 'school_tournament_question_changed'; END IF;
      SELECT * INTO existing FROM public.kq_school_tournament_answers a WHERE room_id=r.id AND user_id=p_user_id
        AND r.plan->a.position->'question'->>'id'=p_command->>'questionId';
      IF FOUND THEN
        IF existing.option_id IS DISTINCT FROM p_command->>'optionId' THEN RAISE EXCEPTION 'school_tournament_answer_locked'; END IF;
        INSERT INTO public.kq_school_tournament_requests VALUES(p_user_id,key,p_command);
        RETURN public.kq_school_tournament_snapshot(p_user_id,true);
      END IF;
      IF NOT member.is_active OR member.left_at IS NOT NULL THEN RAISE EXCEPTION 'school_tournament_not_active'; END IF;
      IF r.status<>'question' OR r.plan->r.position->'question'->>'id' IS DISTINCT FROM p_command->>'questionId'
        OR received_at<r.opened_at OR received_at>=r.closes_at THEN RAISE EXCEPTION 'school_tournament_question_changed'; END IF;
      item:=r.plan->r.position;
      IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(item->'question'->'options') o WHERE o->>'id'=p_command->>'optionId') THEN RAISE EXCEPTION 'school_tournament_invalid'; END IF;
      elapsed:=LEAST(20000,GREATEST(0,floor(extract(epoch FROM received_at-r.opened_at)*1000)::INTEGER));
      correct:=p_command->>'optionId'=item->'answer'->>'correctOptionId';
      points:=CASE WHEN correct THEN 100+floor(50*(20000-elapsed)/20000.0)::INTEGER ELSE 0 END;
      INSERT INTO public.kq_school_tournament_answers VALUES(r.id,p_user_id,r.position,p_command->>'optionId',correct,points,elapsed,received_at);
      PERFORM public.kq_school_tournament_tick(r.id,current_at);
    END IF;
  END IF;
  INSERT INTO public.kq_school_tournament_requests VALUES(p_user_id,key,p_command);
  RETURN public.kq_school_tournament_snapshot(p_user_id);
END $$;


REVOKE ALL ON FUNCTION public.kq_school_tournament_eligible_replays(UUID) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.kq_school_tournament_finish_legacy(UUID,TEXT,TIMESTAMPTZ) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.kq_school_tournament_tick_legacy(UUID,TIMESTAMPTZ) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.kq_school_tournament_finish(UUID,TEXT,TIMESTAMPTZ) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.kq_school_tournament_tick(UUID,TIMESTAMPTZ) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.kq_school_qualification_normalize(TEXT) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.kq_school_qualification_plan_valid(JSONB) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.kq_school_qualification_feedback(JSONB,TEXT,TEXT,BOOLEAN,BOOLEAN,INTEGER) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.kq_school_qualification_snapshot(public.kq_school_tournament_rooms,UUID) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.kq_school_qualification_command(public.kq_school_tournament_rooms,public.kq_school_tournament_participants,JSONB,TIMESTAMPTZ) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.rpc_kq_school_tournament(UUID,JSONB,JSONB) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_school_tournament(UUID,JSONB,JSONB) TO service_role;
COMMIT;
