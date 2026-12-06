BEGIN;

-- Keep plant milestones and playable windows separate. The transaction that
-- opens a die owns its confirmed deadline, including after an offline catch-up.
CREATE FUNCTION public.kq_culture_event_window(p_cycle jsonb,p_index integer)
RETURNS TABLE(open_at timestamptz, close_at timestamptz)
LANGUAGE sql STABLE STRICT SET search_path='' AS $$
 WITH e AS (
   SELECT (p_cycle#>>array['events',p_index::text,'opensAt'])::timestamptz AS planned,
          (p_cycle#>>array['events',p_index::text,'closesAt'])::timestamptz AS nominal_close,
          (p_cycle->>'spedUpAt')::timestamptz AS cutover,
          coalesce((p_cycle->>'migratedAt')::timestamptz,(p_cycle->>'plantedAt')::timestamptz) AS floor_at,
          CASE WHEN p_index>0 THEN (p_cycle#>>array['events',(p_index-1)::text,'settledAt'])::timestamptz END AS prior_settled
 ), bounds AS (
   SELECT greatest(planned,floor_at,CASE WHEN nominal_close>cutover THEN prior_settled END) AS opened,
          nominal_close, cutover
   FROM e
 )
 SELECT opened, CASE WHEN nominal_close>cutover THEN greatest(nominal_close,opened+interval '24 hours')
                     ELSE nominal_close END
 FROM bounds
$$;
REVOKE ALL ON FUNCTION public.kq_culture_event_window(jsonb,integer) FROM PUBLIC,anon,authenticated,service_role;

-- A nullable durable switch. Do not schedule activation until the economy
-- and all other independent elapsed-time mechanisms have been reconciled.
CREATE TABLE public.kq_game_clock_policy (
 singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
 cutover_at timestamptz CHECK (cutover_at=date_trunc('milliseconds',cutover_at))
);
ALTER TABLE public.kq_game_clock_policy ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.kq_game_clock_policy FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.rpc_kq_game_clock_cutover() RETURNS timestamptz
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT cutover_at FROM public.kq_game_clock_policy WHERE singleton
$$;
REVOKE ALL ON FUNCTION public.rpc_kq_game_clock_cutover() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_game_clock_cutover() TO service_role;

CREATE FUNCTION public.kq_retime_culture_deadline(p_at timestamptz,p_cutover timestamptz) RETURNS timestamptz
LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 SELECT CASE WHEN p_at<=p_cutover THEN p_at
 ELSE p_cutover+ceil(extract(epoch FROM(p_at-p_cutover))*1000/3)*interval '1 millisecond' END
$$;

-- Shared continuous clock for the following economic reconciliation. Both
-- directions use the same cutoff and are identity mappings on past dates.
CREATE FUNCTION public.kq_game_elapsed_seconds(p_origin timestamptz,p_at timestamptz,p_cutover timestamptz)
RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE WHEN p_origin IS NULL OR p_at IS NULL THEN NULL
   ELSE greatest(0,extract(epoch FROM(p_at-p_origin)))
     + CASE WHEN p_cutover IS NULL THEN 0
            ELSE 2*greatest(0,extract(epoch FROM(p_at-greatest(p_cutover,p_origin)))) END
   END
$$;

CREATE FUNCTION public.kq_game_elapsed_deadline(p_origin timestamptz,p_elapsed_seconds numeric,p_cutover timestamptz)
RETURNS timestamptz LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE WHEN p_cutover IS NULL THEN p_origin+p_elapsed_seconds*interval '1 second'
        ELSE public.kq_retime_culture_deadline(p_origin+p_elapsed_seconds*interval '1 second',greatest(p_origin,p_cutover))
        END
$$;
REVOKE ALL ON FUNCTION public.kq_game_elapsed_seconds(timestamptz,timestamptz,timestamptz),
 public.kq_game_elapsed_deadline(timestamptz,numeric,timestamptz) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.kq_retime_culture_cycle(p_cycle jsonb,p_cutover timestamptz) RETURNS jsonb
LANGUAGE sql STABLE STRICT SET search_path='' AS $$
 WITH planned AS (
  SELECT value AS e,ordinality,
   (value->>'opensAt')::timestamptz AS opens,(value->>'closesAt')::timestamptz AS closes
  FROM jsonb_array_elements(p_cycle->'events') WITH ORDINALITY
 ), moved AS (
  SELECT ordinality,CASE
   WHEN e->>'status' IN ('resolved','expired') OR closes<=p_cutover THEN e
   WHEN opens<=p_cutover THEN
      jsonb_set(e,'{closesAt}',to_jsonb(to_char(greatest(closes,p_cutover+interval '24 hours') AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')))
   ELSE
      e||jsonb_build_object('opensAt',to_char(public.kq_retime_culture_deadline(opens,p_cutover) AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
          'closesAt',to_char(greatest(public.kq_retime_culture_deadline(opens,p_cutover)+interval '1 millisecond',
                             public.kq_retime_culture_deadline(closes,p_cutover)) AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))
   END AS event
  FROM planned
 )
 SELECT CASE WHEN p_cycle ? 'spedUpAt' THEN p_cycle ELSE
  p_cycle||jsonb_build_object('spedUpAt',to_char(p_cutover AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'events',(SELECT jsonb_agg(event ORDER BY ordinality) FROM moved))
  ||CASE WHEN p_cycle ? 'dryingReadyAt' THEN jsonb_build_object('dryingReadyAt',CASE WHEN (p_cycle->>'dryingReadyAt')::timestamptz<=p_cutover THEN p_cycle->>'dryingReadyAt' ELSE to_char(public.kq_retime_culture_deadline((p_cycle->>'dryingReadyAt')::timestamptz,p_cutover) AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') END) ELSE '{}'::jsonb END
 END
$$;
REVOKE ALL ON FUNCTION public.kq_retime_culture_deadline(timestamptz,timestamptz), public.kq_retime_culture_cycle(jsonb,timestamptz)
 FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.rpc_kq_culture_cycle_clock(p_user_id uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE at timestamptz:=clock_timestamp(); origin timestamptz; pending jsonb; cutover timestamptz:=public.rpc_kq_game_clock_cutover();
BEGIN
 SELECT coalesce(c.business_started_at,w.created_at) INTO origin FROM public.kq_equipment_wallets w
 LEFT JOIN public.kq_commerce_accounts c ON c.user_id=w.user_id WHERE w.user_id=p_user_id;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id,'state',r.state,'startedAt',r.started_at,
  'updatedAt',r.updated_at) ORDER BY r.started_at,r.id),'[]'::jsonb) INTO pending
 FROM public.kq_runs r WHERE r.user_id=p_user_id AND r.status='active' AND r.campaign_id IS NULL
 AND r.state->>'phase'<>'complete'
 AND ((NOT(r.state ? 'cultureCycle') AND origin IS NOT NULL AND r.state->>'varietyCode' ~ '^HH2026-0(0[1-9]|[1-4][0-9]|5[0-2])$')
  OR (cutover<=at AND r.state ? 'cultureCycle' AND NOT(r.state->'cultureCycle' ? 'spedUpAt'))
  OR ((r.state->>'stageIndex')::int<5 AND EXISTS(SELECT FROM jsonb_array_elements(r.state#>'{cultureCycle,events}') e
   WHERE (e->>'status'='upcoming' AND (e->>'opensAt')::timestamptz<=at)
      OR (e->>'status'='available' AND (e->>'closesAt')::timestamptz<=at))));
 RETURN jsonb_build_object('serverNow',at,'businessStartedAt',origin,'cutoverAt',cutover,'pending',pending);
END $$;

CREATE OR REPLACE FUNCTION public.rpc_kq_settle_culture_cycle(p_user_id uuid,p_run_id uuid,p_expected_updated_at timestamptz,
 p_step text,p_index integer,p_at timestamptz,p_next_state jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r public.kq_runs%ROWTYPE; event jsonb; next_event jsonb; plan jsonb; boundary timestamptz;
 sample jsonb; next_state jsonb:=p_next_state;
 playable record; cutover timestamptz;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 SELECT * INTO r FROM public.kq_runs WHERE id=p_run_id AND user_id=p_user_id AND status='active'
  AND campaign_id IS NULL FOR UPDATE;
 IF NOT FOUND OR r.updated_at IS DISTINCT FROM p_expected_updated_at THEN RETURN NULL; END IF;
 IF p_at IS NULL OR p_at>clock_timestamp() OR p_next_state IS NULL THEN RAISE EXCEPTION 'kq_cycle_boundary'; END IF;
 IF p_step='retime' THEN
  cutover:=public.rpc_kq_game_clock_cutover();
  IF cutover IS NULL OR cutover>clock_timestamp() OR p_at IS DISTINCT FROM cutover OR NOT(r.state ? 'cultureCycle')
    OR r.state->'cultureCycle' ? 'spedUpAt' THEN RAISE EXCEPTION 'kq_cycle_retime'; END IF;
  next_state:=jsonb_set(r.state,'{cultureCycle}',public.kq_retime_culture_cycle(r.state->'cultureCycle',cutover));
 ELSIF p_step='initialize' THEN
  IF r.state ? 'cultureCycle'
   OR p_next_state#>>'{cultureCycle,migratedAt}' IS NULL THEN RAISE EXCEPTION 'kq_cycle_initialize'; END IF;
  next_state:=r.state||jsonb_build_object('cultureCycle',p_next_state->'cultureCycle');
 ELSE
  event:=r.state#>ARRAY['cultureCycle','events',p_index::text];
  next_event:=p_next_state#>ARRAY['cultureCycle','events',p_index::text];
  IF p_index NOT BETWEEN 0 AND 4 OR event IS NULL OR next_event IS NULL
   OR (r.state#>'{cultureCycle,plantedAt}') IS DISTINCT FROM (p_next_state#>'{cultureCycle,plantedAt}')
   OR (r.state#>'{cultureCycle,profileVersion}') IS DISTINCT FROM (p_next_state#>'{cultureCycle,profileVersion}')
   OR (r.state->'usedCards') IS DISTINCT FROM (p_next_state->'usedCards')
  THEN RAISE EXCEPTION 'kq_cycle_state'; END IF;
  IF p_step='open' AND event->>'status'='upcoming' AND next_event->>'status'='available' THEN
   SELECT * INTO playable FROM public.kq_culture_event_window(r.state->'cultureCycle',p_index);
   boundary:=playable.open_at;
   IF playable.close_at IS DISTINCT FROM (next_event->>'closesAt')::timestamptz
      OR boundary IS DISTINCT FROM (next_event->>'openedAt')::timestamptz
   THEN RAISE EXCEPTION 'kq_cycle_boundary'; END IF;
  ELSIF p_step='expire' AND event->>'status'='available' AND next_event->>'status'='expired' THEN
   boundary:=(event->>'closesAt')::timestamptz;
  ELSE RAISE EXCEPTION 'kq_cycle_step';
  END IF;
  IF p_at IS DISTINCT FROM boundary THEN RAISE EXCEPTION 'kq_cycle_boundary'; END IF;
  SELECT state INTO plan FROM public.kq_warehouse_layouts WHERE user_id=p_user_id;
  IF plan IS NOT NULL THEN
   -- Never move a water anchor backwards when a historical operation has
   -- already settled a later time (for example during deployment).
   boundary:=greatest(boundary,r.warehouse_water_at);
   PERFORM set_config('kq.irrigation_transition_at',boundary::text,true);
   PERFORM public.kq_warehouse_care_settle(p_user_id,plan,boundary,false);
   IF p_step='open' THEN
    SELECT jsonb_build_object('zoneId',n.zone_id,'runId',r.id,
     'waterPercent',n.water,'nutritionStatus',CASE WHEN public.kq_irrigation_nutrition_recent(r.id,boundary) THEN 'recent' END,
     'lastNutritionAt',z->'lastNutritionAt','lastNutritionProduct',z->'lastNutritionProduct') INTO sample
    FROM public.kq_warehouse_care_needs(p_user_id,boundary) n
    LEFT JOIN LATERAL (
     SELECT z FROM jsonb_array_elements(public.kq_irrigation_snapshot(p_user_id,plan,boundary)->'zones') z
     WHERE z->>'zoneId'=n.zone_id
    ) z ON true WHERE n.run_id=r.id;
    IF sample IS NOT NULL THEN
     next_state:=jsonb_set(next_state,ARRAY['cultureCycle','events',p_index::text,'irrigation'],sample);
    END IF;
   END IF;
  END IF;
 END IF;
 PERFORM set_config('kq.culture_cycle_settling',p_run_id::text,true);
 UPDATE public.kq_runs SET state=next_state,updated_at=greatest(clock_timestamp(),r.updated_at+interval '1 microsecond')
 WHERE id=p_run_id RETURNING * INTO r;
 RETURN jsonb_build_object('id',r.id,'state',r.state,'startedAt',r.started_at,'updatedAt',r.updated_at);
END $$;

-- Existing action, card and work RPCs all write through this row. Enforce
-- the window again at the database clock after their transaction locks.
CREATE OR REPLACE FUNCTION public.kq_culture_cycle_action_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE i integer:=coalesce((OLD.state->>'stageIndex')::int,0); event jsonb; at timestamptz:=clock_timestamp();
BEGIN
 IF NOT (OLD.state ? 'cultureCycle')
  OR current_setting('kq.culture_cycle_settling',true)=OLD.id::text THEN RETURN NEW; END IF;
 IF i>=5 THEN
  IF at<(OLD.state#>>'{cultureCycle,dryingReadyAt}')::timestamptz
   AND ((NEW.state->>'phase'='rolled' AND OLD.state->>'phase'='prepare')
    OR NEW.state->'usedCards' IS DISTINCT FROM OLD.state->'usedCards')
  THEN RAISE EXCEPTION 'kq_cycle_drying'; END IF;
  RETURN NEW;
 END IF;
 IF i<4 AND (NEW.state->>'stageIndex')::int IS DISTINCT FROM i THEN RAISE EXCEPTION 'kq_cycle_waiting'; END IF;
 IF (NEW.state->>'phase'='rolled' AND OLD.state->>'phase'='prepare')
  OR (OLD.state->>'phase'='rolled' AND NEW.state->>'phase' IN ('resolved','complete'))
  OR NEW.state->'usedCards' IS DISTINCT FROM OLD.state->'usedCards'
  OR ((NEW.state->>'stageIndex')::int=i AND (
   NEW.state->'heritageUsed' IS DISTINCT FROM OLD.state->'heritageUsed'
   OR NEW.state->'heritageArmed' IS DISTINCT FROM OLD.state->'heritageArmed'
   OR NEW.state->'handRedrawsUsed' IS DISTINCT FROM OLD.state->'handRedrawsUsed')) THEN
  event:=OLD.state#>ARRAY['cultureCycle','events',i::text];
  IF event->>'status' IS DISTINCT FROM 'available' OR at<coalesce((event->>'openedAt')::timestamptz,(event->>'opensAt')::timestamptz) OR at>=(event->>'closesAt')::timestamptz
  THEN RAISE EXCEPTION 'kq_cycle_waiting'; END IF;
  IF OLD.state->>'phase'='rolled' AND NEW.state->>'phase' IN ('resolved','complete')
   AND NEW.state#>>ARRAY['cultureCycle','events',i::text,'status'] IS DISTINCT FROM 'resolved'
  THEN RAISE EXCEPTION 'kq_cycle_state'; END IF;
 END IF;
 RETURN NEW;
END $$;

COMMIT;
