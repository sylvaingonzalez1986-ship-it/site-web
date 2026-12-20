BEGIN;
SET LOCAL lock_timeout='5s';

-- Empty by default. A dated rollout is a separate operator action.
CREATE TABLE public.kq_companion_mineral_rollout (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 begins_at timestamptz NOT NULL CHECK(isfinite(begins_at)),
 paused boolean NOT NULL DEFAULT false
);
ALTER TABLE public.kq_companion_mineral_rollout ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_companion_mineral_rollout FROM PUBLIC,anon,authenticated,service_role;

ALTER TABLE public.kq_living_beds ADD COLUMN companion_mineral_started_at timestamptz;
CREATE INDEX kq_bed_companion_mineral_enrollment_due
 ON public.kq_living_beds(companion_mineral_attempted_at NULLS FIRST,user_id,zone_id)
 WHERE companion_mineral_at IS NULL AND companion_state IS NOT NULL;

CREATE FUNCTION public.kq_try_start_companion_minerals_v1(p_user uuid,p_zone text,p_expected_run uuid)
RETURNS boolean LANGUAGE plpgsql SET search_path='' AS $$
DECLARE
 b public.kq_living_beds; r public.kq_runs; at_time timestamptz; cut timestamptz;
 stamped jsonb; anchored timestamptz; cycle jsonb; old_window record;
BEGIN
 -- Same lock order as root settlement. If a sowing/closing wins, retry
 -- rather than carrying a stale run identity into the bed.
 IF p_expected_run IS NOT NULL THEN
  SELECT * INTO r FROM public.kq_runs WHERE id=p_expected_run AND user_id=p_user
   AND warehouse_zone_id=p_zone AND status='active' AND campaign_id IS NULL FOR UPDATE SKIP LOCKED;
  IF NOT FOUND THEN RETURN false; END IF;
 END IF;
 SELECT * INTO b FROM public.kq_living_beds WHERE user_id=p_user AND zone_id=p_zone
  AND active_run IS NOT DISTINCT FROM p_expected_run AND companion_mineral_at IS NULL
  FOR UPDATE SKIP LOCKED;
 IF NOT FOUND THEN RETURN false; END IF;
 at_time:=clock_timestamp();
 IF NOT EXISTS(SELECT FROM public.kq_companion_mineral_rollout WHERE begins_at<=at_time AND NOT paused)
  OR jsonb_typeof(b.companion_state->'plants') IS DISTINCT FROM 'array'
  OR NOT EXISTS(SELECT FROM jsonb_array_elements(b.companion_state->'plants') x
    WHERE x->>'container'='bed' AND x->>'stage'<>'senescent')
  THEN RETURN false; END IF;
 IF b.feed_ready_at IS NOT NULL THEN RETURN false; END IF;
 IF p_expected_run IS NOT NULL THEN
  cycle:=r.state->'cultureCycle';
  cut:=public.rpc_kq_game_clock_cutover();
  IF coalesce((r.state->>'stageIndex')::integer,5)>=4
   OR (cut IS NOT NULL AND cut<=at_time AND NOT coalesce(cycle ? 'spedUpAt',false))
   OR cycle->'rootNitrogenVersion' IS DISTINCT FROM '1'
   OR cycle->'rootPKVersion' IS DISTINCT FROM '1'
   OR cycle->'rootMgVersion' IS DISTINCT FROM '1'
   OR jsonb_typeof(cycle->'events') IS DISTINCT FROM 'array'
   OR jsonb_array_length(cycle->'events')<>5 THEN RETURN false; END IF;
  FOR old_window IN SELECT w.open_at,e.value
     FROM jsonb_array_elements(cycle->'events') WITH ORDINALITY AS e(value,ord)
     LEFT JOIN LATERAL public.kq_culture_event_window(cycle,(e.ord-1)::integer) w ON true
    WHERE e.ord<=4 AND e.value->>'status'='upcoming'
  LOOP
   -- Do not let a missed reading start on a future reserve.
   IF old_window.open_at IS NULL OR old_window.open_at<=at_time THEN RETURN false; END IF;
  END LOOP;
 END IF;

 -- Advance the existing physical model without mineral receipts before
 -- enrollment, exactly as if an ordinary checkpoint occurred at this time.
 stamped:=public.kq_bed_companion_project(b.companion_state,at_time,b);
 anchored:=(stamped->>'at')::timestamptz;
 IF anchored IS NULL OR anchored>at_time THEN RETURN false; END IF;
 UPDATE public.kq_living_beds SET companion_state=stamped-'mineralIntervals',
  companion_mineral_at=anchored,companion_mineral_started_at=at_time,
  companion_mineral_carry=NULL,companion_mineral_attempted_at=at_time
 WHERE user_id=p_user AND zone_id=p_zone;
 RETURN true;
END $$;

CREATE FUNCTION public.kq_start_companion_minerals_due_v1(p_limit integer)
RETURNS integer LANGUAGE plpgsql SET search_path='' AS $$
DECLARE pending record; started integer:=0;
BEGIN
 IF NOT EXISTS(SELECT FROM public.kq_companion_mineral_rollout WHERE begins_at<=statement_timestamp() AND NOT paused) THEN RETURN 0; END IF;
 FOR pending IN SELECT user_id,zone_id,active_run FROM public.kq_living_beds b
  WHERE companion_mineral_at IS NULL AND companion_state IS NOT NULL AND feed_ready_at IS NULL
   AND jsonb_typeof(companion_state->'plants')='array'
   AND EXISTS(SELECT FROM jsonb_array_elements(companion_state->'plants') x WHERE x->>'container'='bed' AND x->>'stage'<>'senescent')
   AND (companion_mineral_attempted_at IS NULL OR companion_mineral_attempted_at<=statement_timestamp()-interval '30 minutes')
  ORDER BY companion_mineral_attempted_at NULLS FIRST,user_id,zone_id LIMIT p_limit
 LOOP
  IF public.kq_try_start_companion_minerals_v1(pending.user_id,pending.zone_id,pending.active_run) THEN
   started:=started+1;
  ELSE
   -- Throttle omissions using a skip-locked single-row target. This changes
   -- no game state and prevents an old unsupported run starving newcomers.
   WITH owed AS (SELECT user_id,zone_id FROM public.kq_living_beds
    WHERE user_id=pending.user_id AND zone_id=pending.zone_id AND companion_mineral_at IS NULL
    FOR UPDATE SKIP LOCKED)
   UPDATE public.kq_living_beds b SET companion_mineral_attempted_at=statement_timestamp()
   FROM owed WHERE b.user_id=owed.user_id AND b.zone_id=owed.zone_id;
  END IF;
 END LOOP;
 RETURN started;
END $$;

DO $apply$
DECLARE fn regprocedure; def text; needle text; replacement text;
BEGIN
 FOR fn,needle,replacement IN SELECT * FROM (VALUES
 ('public.kq_settle_companion_minerals_v1(uuid,text,timestamptz,integer,uuid)'::regprocedure,
  $s$increase:=(a->>'increase')::int;$s$,
  $s$increase:=CASE WHEN b.companion_mineral_started_at IS NOT NULL
      AND cursor_at<b.companion_mineral_started_at THEN 0 ELSE (a->>'increase')::int END;$s$),
 ('public.kq_seal_companion_mineral_boundary_v1(uuid,text,uuid,timestamptz)'::regprocedure,
  $s$ IF NOT FOUND THEN RETURN false; END IF;$s$,
  $s$ IF NOT FOUND OR EXISTS(SELECT FROM public.kq_companion_mineral_rollout WHERE paused) THEN RETURN false; END IF;$s$),
 ('public.rpc_kq_rest_companion_minerals_due(integer)'::regprocedure,
  $s$ FOR b IN SELECT * FROM public.kq_living_beds$s$,
  $s$ IF EXISTS(SELECT FROM public.kq_companion_mineral_rollout WHERE paused) THEN
  RETURN jsonb_build_object('processedBeds',0,'blockedBeds',0,'failedBeds',0,'ticks',0);
 END IF;
 PERFORM public.kq_start_companion_minerals_due_v1(p_limit);
 FOR b IN SELECT * FROM public.kq_living_beds$s$)
 ) changes(fn,needle,replacement)
 LOOP
  def:=pg_get_functiondef(fn);
  IF length(def)-length(replace(def,needle,''))<>length(needle) THEN
   RAISE EXCEPTION 'kq_companion_mineral_cutover_drift: %',fn;
  END IF;
  EXECUTE replace(def,needle,replacement);
 END LOOP;
END $apply$;
REVOKE ALL ON FUNCTION public.kq_try_start_companion_minerals_v1(uuid,text,uuid),
 public.kq_start_companion_minerals_due_v1(integer),
 public.kq_settle_companion_minerals_v1(uuid,text,timestamptz,integer,uuid)
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
