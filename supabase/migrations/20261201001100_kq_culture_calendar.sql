BEGIN;

-- Only return lots requiring a transition. The displayed clock uses the
-- business origin even when the player currently has no active lot.
CREATE FUNCTION public.rpc_kq_culture_cycle_clock(p_user_id uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE at timestamptz:=clock_timestamp(); origin timestamptz; pending jsonb;
BEGIN
 SELECT coalesce(c.business_started_at,w.created_at) INTO origin FROM public.kq_equipment_wallets w
 LEFT JOIN public.kq_commerce_accounts c ON c.user_id=w.user_id WHERE w.user_id=p_user_id;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id,'state',r.state,'startedAt',r.started_at,
  'updatedAt',r.updated_at) ORDER BY r.started_at,r.id),'[]'::jsonb) INTO pending
 FROM public.kq_runs r WHERE r.user_id=p_user_id AND r.status='active' AND r.campaign_id IS NULL
 AND r.state->>'phase'<>'complete'
 AND ((NOT(r.state ? 'cultureCycle') AND origin IS NOT NULL AND r.state->>'varietyCode' ~ '^HH2026-0(0[1-9]|[1-4][0-9]|5[0-2])$')
  OR ((r.state->>'stageIndex')::int<5 AND EXISTS(SELECT FROM jsonb_array_elements(r.state#>'{cultureCycle,events}') e
   WHERE (e->>'status'='upcoming' AND (e->>'opensAt')::timestamptz<=at)
      OR (e->>'status'='available' AND (e->>'closesAt')::timestamptz<=at))));
 RETURN jsonb_build_object('serverNow',at,'businessStartedAt',origin,'pending',pending);
END $$;

CREATE FUNCTION public.rpc_kq_settle_culture_cycle(p_user_id uuid,p_run_id uuid,p_expected_updated_at timestamptz,
 p_step text,p_index integer,p_at timestamptz,p_next_state jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r public.kq_runs%ROWTYPE; event jsonb; next_event jsonb; plan jsonb; boundary timestamptz;
 sample jsonb; next_state jsonb:=p_next_state;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 SELECT * INTO r FROM public.kq_runs WHERE id=p_run_id AND user_id=p_user_id AND status='active'
  AND campaign_id IS NULL FOR UPDATE;
 IF NOT FOUND OR r.updated_at IS DISTINCT FROM p_expected_updated_at THEN RETURN NULL; END IF;
 IF p_at IS NULL OR p_at>clock_timestamp() OR p_next_state IS NULL THEN RAISE EXCEPTION 'kq_cycle_boundary'; END IF;
 IF p_step='initialize' THEN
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
   boundary:=greatest((event->>'opensAt')::timestamptz,(r.state#>>'{cultureCycle,migratedAt}')::timestamptz);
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
CREATE FUNCTION public.kq_culture_cycle_action_guard() RETURNS trigger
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
  IF event->>'status' IS DISTINCT FROM 'available' OR at<(event->>'opensAt')::timestamptz OR at>=(event->>'closesAt')::timestamptz
  THEN RAISE EXCEPTION 'kq_cycle_waiting'; END IF;
  IF OLD.state->>'phase'='rolled' AND NEW.state->>'phase' IN ('resolved','complete')
   AND NEW.state#>>ARRAY['cultureCycle','events',i::text,'status'] IS DISTINCT FROM 'resolved'
  THEN RAISE EXCEPTION 'kq_cycle_state'; END IF;
 END IF;
 RETURN NEW;
END $$;

CREATE TRIGGER kq_culture_cycle_action_guard BEFORE UPDATE OF state ON public.kq_runs
 FOR EACH ROW EXECUTE FUNCTION public.kq_culture_cycle_action_guard();

REVOKE ALL ON FUNCTION public.rpc_kq_culture_cycle_clock(uuid),
 public.rpc_kq_settle_culture_cycle(uuid,uuid,timestamptz,text,integer,timestamptz,jsonb),
 public.kq_culture_cycle_action_guard() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_culture_cycle_clock(uuid),
 public.rpc_kq_settle_culture_cycle(uuid,uuid,timestamptz,text,integer,timestamptz,jsonb) TO service_role;

COMMIT;
