BEGIN;
SET LOCAL lock_timeout='5s';

-- Store original appointments in the segment ledger. Effective deadlines
-- are projections; shorter remaining time must not credit work twice.
CREATE FUNCTION public.kq_processing_clock_deadline(p_started TIMESTAMPTZ,p_signed TIMESTAMPTZ)
RETURNS TIMESTAMPTZ LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT CASE WHEN p_started IS NULL OR p_signed IS NULL OR p_signed>='9999-01-01T00:00:00Z'::timestamptz OR cutover IS NULL
             THEN p_signed
             ELSE public.kq_retime_culture_deadline(p_signed,greatest(p_started,cutover)) END
 FROM (SELECT public.rpc_kq_game_clock_cutover() cutover) clock;
$$;
REVOKE ALL ON FUNCTION public.kq_processing_clock_deadline(TIMESTAMPTZ,TIMESTAMPTZ) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION pg_temp.kq_clock_processing_patch(p_target REGPROCEDURE,p_before TEXT,p_after TEXT)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE body TEXT:=pg_get_functiondef(p_target);
BEGIN
 IF (length(body)-length(replace(body,p_before,'')))/length(p_before)<>1
 THEN RAISE EXCEPTION 'clock_processing_definition_changed: % / %',p_target,p_before; END IF;
 EXECUTE replace(body,p_before,p_after);
END $$;

SELECT pg_temp.kq_clock_processing_patch('public.kq_processing_machine_before_production(uuid,text[],uuid)',
 $a$SELECT b.processing_ready_at until_at$a$,
 $b$SELECT public.kq_processing_clock_deadline(b.processing_started_at,b.processing_ready_at) until_at$b$);
SELECT pg_temp.kq_clock_processing_patch('public.kq_processing_machine_before_production(uuid,text[],uuid)',
 $a$SELECT (j.segments->-1->>'machineReadyAt')::TIMESTAMPTZ FROM$a$,
 $b$SELECT public.kq_processing_clock_deadline((j.segments->-1->>'startedAt')::TIMESTAMPTZ,(j.segments->-1->>'machineReadyAt')::TIMESTAMPTZ) FROM$b$);

DO $$ DECLARE target REGPROCEDURE;
BEGIN
 FOREACH target IN ARRAY ARRAY[
  'public.kq_processing_work_preview(uuid,uuid,jsonb)'::regprocedure,
  'public.kq_processing_work_preview_actor(uuid,uuid,jsonb,text)'::regprocedure
 ] LOOP
  PERFORM pg_temp.kq_clock_processing_patch(target,
   $a$COALESCE(c.business_started_at,w.created_at)+current_day*interval '4 hours'$a$,
   $b$public.kq_game_elapsed_deadline(COALESCE(c.business_started_at,w.created_at),current_day::numeric*14400,public.rpc_kq_game_clock_cutover())$b$);
  PERFORM pg_temp.kq_clock_processing_patch(target,
   $a$SELECT (j.segments->-1->>'readyAt')::TIMESTAMPTZ until_at$a$,
   $b$SELECT public.kq_processing_clock_deadline((j.segments->-1->>'startedAt')::TIMESTAMPTZ,(j.segments->-1->>'readyAt')::TIMESTAMPTZ) until_at$b$);
  PERFORM pg_temp.kq_clock_processing_patch(target,
   $a$(last_segment->>'readyAt')::TIMESTAMPTZ>now()$a$,
   $b$public.kq_processing_clock_deadline((last_segment->>'startedAt')::TIMESTAMPTZ,(last_segment->>'readyAt')::TIMESTAMPTZ)>now()$b$);
  PERFORM pg_temp.kq_clock_processing_patch(target,
   $a$extract(epoch FROM deadline-starts)$a$,
   $b$public.kq_game_elapsed_seconds(starts,deadline,public.rpc_kq_game_clock_cutover())$b$);
  PERFORM pg_temp.kq_clock_processing_patch(target,
   $a$THEN starts+active_hours*interval '600 seconds' ELSE NULL END$a$,
   $b$THEN public.kq_game_elapsed_deadline(starts,active_hours*600,public.rpc_kq_game_clock_cutover()) ELSE NULL END$b$);
  PERFORM pg_temp.kq_clock_processing_patch(target,
   $a$(e->>'endsAt')::TIMESTAMPTZ>now()$a$,
   $b$public.kq_staff_effective_contract_end(e)>now()$b$);
  PERFORM pg_temp.kq_clock_processing_patch(target,
   $a$COALESCE((employee->>'endsAt')::TIMESTAMPTZ,deadline)$a$,
   $b$COALESCE(public.kq_staff_effective_contract_end(employee),deadline)$b$);
 END LOOP;
END $$;

-- Snapshot/projection is shared by the read API, receipt replays and UI.
-- Compute from elapsed game time and the original signed span, not from
-- civil time divided by the newly shortened span.
CREATE FUNCTION public.kq_processing_jobs_snapshot_at(p_user UUID,p_at TIMESTAMPTZ) RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT COALESCE(jsonb_agg(jsonb_build_object('id',j.flower_id,'version',1,'flowerId',j.flower_id,'route',j.route,
  'inputGrams',j.input_grams,'nominalHours',j.nominal_hours,'remainingNominalHours',j.nominal_hours-j.nominal_done,
  'fundedGrams',j.input_grams*j.nominal_done/j.nominal_hours,
  'completedGrams',j.input_grams*(j.nominal_done-(s->>'nominalHours')::NUMERIC*(1-progress.fraction))/j.nominal_hours,
  'remainingGrams',j.input_grams*(1-(j.nominal_done-(s->>'nominalHours')::NUMERIC*(1-progress.fraction))/j.nominal_hours),
  'status',CASE WHEN due.active_ready>p_at THEN 'running' WHEN j.nominal_done<j.nominal_hours THEN 'blocked'
   WHEN due.final_ready>p_at THEN 'passive' ELSE 'completed' END,
  'startedAt',s->'startedAt','readyAt',due.active_ready,'finalReadyAt',due.final_ready,'createdAt',j.created_at,
  'delegated',j.delegated,'actor',s->'actor','bookedHours',s->'bookedHours','activeHours',s->'activeHours',
  'passiveHours',j.passive_hours,'remainingHours',COALESCE((s#>>'{actor,remainingHours}')::NUMERIC,0),'plan',j.work) ORDER BY j.created_at,j.flower_id),'[]'::JSONB)
 FROM public.kq_processing_jobs j CROSS JOIN LATERAL (SELECT j.segments->-1 s) last
 CROSS JOIN LATERAL (SELECT (s->>'startedAt')::TIMESTAMPTZ starts,(s->>'readyAt')::TIMESTAMPTZ signed_ready) times
 CROSS JOIN LATERAL (SELECT public.kq_processing_clock_deadline(times.starts,times.signed_ready) active_ready,
  public.kq_processing_clock_deadline(times.starts,(s->>'finalReadyAt')::TIMESTAMPTZ) final_ready) due
 CROSS JOIN LATERAL (SELECT LEAST(1,public.kq_game_elapsed_seconds(times.starts,p_at,public.rpc_kq_game_clock_cutover())
  /GREATEST(.000001,extract(epoch FROM times.signed_ready-times.starts))) fraction) progress
 WHERE j.user_id=p_user;
$$;
REVOKE ALL ON FUNCTION public.kq_processing_jobs_snapshot_at(UUID,TIMESTAMPTZ) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.kq_processing_jobs_snapshot(p_user UUID) RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT public.kq_processing_jobs_snapshot_at(p_user,now())
$$;

-- These are the guards behind their later wrappers. The unfinished
-- Commerce marker is preserved even if the funded segment is complete.
SELECT pg_temp.kq_clock_processing_patch('public.kq_commerce_command_before_invoice_batch(uuid,text,jsonb,uuid)',
 $a$b.processing_ready_at>now() AND s.route=b.route$a$,
 $b$public.kq_processing_clock_deadline(b.processing_started_at,b.processing_ready_at)>now() AND s.route=b.route$b$);
SELECT pg_temp.kq_clock_processing_patch('public.kq_work_inner_online_command(uuid,text,jsonb,uuid)',
 $a$AND route=s.route AND processing_ready_at>now()$a$,
 $b$AND route=s.route AND public.kq_processing_clock_deadline(processing_started_at,processing_ready_at)>now()$b$);
SELECT pg_temp.kq_clock_processing_patch('public.kq_customer_demand_previous_commerce_state(uuid)',
 $a$THEN b.processing_ready_at ELSE NULL END$a$,
 $b$THEN public.kq_processing_clock_deadline(b.processing_started_at,b.processing_ready_at) ELSE NULL END$b$);
SELECT pg_temp.kq_clock_processing_patch('public.kq_team_work_before_cleaning(uuid)',
 $a$'completesAt',s->'readyAt'$a$,
 $b$'completesAt',public.kq_processing_clock_deadline((s->>'startedAt')::TIMESTAMPTZ,(s->>'readyAt')::TIMESTAMPTZ)$b$);
COMMIT;
