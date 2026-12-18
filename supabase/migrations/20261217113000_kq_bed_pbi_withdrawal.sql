BEGIN;
SET LOCAL lock_timeout='5s';

-- Withdraw a real released cohort (never an illustrated individual). Reuse
-- the account lock, append-only receipt, and daily labour used by the bed.
DO $guard$
BEGIN
 IF to_regprocedure('public.kq_medium_before_pbi_withdrawal(uuid,uuid,jsonb)') IS NULL THEN
  ALTER FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) RENAME TO kq_medium_before_pbi_withdrawal;
  ALTER FUNCTION public.kq_living_bed_snapshot(uuid) RENAME TO kq_living_bed_snapshot_before_pbi_withdrawal;
 END IF;
END $guard$;
CREATE OR REPLACE FUNCTION public.kq_living_bed_snapshot(p_user uuid) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT public.kq_living_bed_snapshot_before_pbi_withdrawal(p_user)||jsonb_build_object('pbiWithdrawal',true)
$$;

CREATE OR REPLACE FUNCTION public.rpc_kq_medium(p_user_id uuid,p_request_key uuid,p_command jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 z text:=p_command->>'zoneId'; release_key text:=p_command->>'releaseKey';
 at_time timestamptz; origin timestamptz; original jsonb; sim jsonb; group_state jsonb; product text;
 b public.kq_living_beds; r public.kq_runs;
 stage_day int; expected_day int; member_count int; group_index int; linked_count int; pending boolean;
BEGIN
 IF p_command->>'action' IS DISTINCT FROM 'bed-pbi-withdraw' THEN
  RETURN public.kq_medium_before_pbi_withdrawal(p_user_id,p_request_key,p_command);
 END IF;
 IF p_user_id IS NULL OR p_request_key IS NULL OR z IS NULL OR length(z) NOT BETWEEN 1 AND 80
  OR jsonb_typeof(p_command->'zoneId') IS DISTINCT FROM 'string'
  OR jsonb_typeof(p_command->'releaseKey') IS DISTINCT FROM 'string'
  OR release_key !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
  OR p_command-ARRAY['action','zoneId','expectedRevision','releaseKey']<>'{}'::jsonb
  THEN RAISE EXCEPTION 'kq_medium_invalid'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 SELECT command INTO original FROM public.kq_medium_receipts WHERE user_id=p_user_id AND request_key=p_request_key;
 IF FOUND THEN
  IF original IS DISTINCT FROM p_command THEN RAISE EXCEPTION 'kq_medium_replay'; END IF;
  RETURN public.kq_medium_before_pbi_withdrawal(p_user_id,NULL,NULL);
 END IF;
 -- Stable lock order: wallet, labour, active run, physical bed.
 SELECT coalesce(c.business_started_at,w.created_at) INTO origin FROM public.kq_equipment_wallets w
 LEFT JOIN public.kq_commerce_accounts c ON c.user_id=w.user_id WHERE w.user_id=p_user_id FOR UPDATE OF w;
 IF NOT FOUND THEN RAISE EXCEPTION 'kq_medium_profile'; END IF;
 PERFORM 1 FROM public.kq_staff_accounts WHERE user_id=p_user_id FOR UPDATE;
 SELECT rr.* INTO r FROM public.kq_runs rr
 JOIN public.kq_living_beds bb ON bb.active_run=rr.id AND bb.user_id=rr.user_id AND bb.zone_id=rr.warehouse_zone_id
 WHERE bb.user_id=p_user_id AND bb.zone_id=z AND rr.campaign_id IS NULL AND rr.status='active'
 AND coalesce((rr.state->>'stageIndex')::int,0)<5
 AND rr.state->>'cultureDead' IS DISTINCT FROM 'true' AND rr.state->>'phase' IS DISTINCT FROM 'complete'
 FOR UPDATE OF rr;
 SELECT * INTO b FROM public.kq_living_beds WHERE user_id=p_user_id AND zone_id=z FOR UPDATE;
 IF NOT FOUND OR NOT EXISTS(SELECT FROM public.kq_warehouse_layouts w
  WHERE w.user_id=p_user_id AND public.kq_living_bed_installed(w.state,z,b.area))
  THEN RAISE EXCEPTION 'kq_bed_unavailable'; END IF;
 IF p_command->'expectedRevision' IS DISTINCT FROM to_jsonb(b.revision) OR b.care_due OR
  r.id IS NULL OR b.active_run IS DISTINCT FROM r.id
  THEN RAISE EXCEPTION 'kq_bed_plan_changed'; END IF;
 at_time:=clock_timestamp();
 sim:=r.state->'incidentSimulation';
 IF r.state->'incidentVersion' IS DISTINCT FROM '1'::jsonb OR sim->'version' IS DISTINCT FROM '1'::jsonb
  OR jsonb_typeof(sim->'day') IS DISTINCT FROM 'number' OR NOT coalesce(sim->>'day' ~ '^[1-9][0-9]{0,8}$',false)
  OR jsonb_typeof(sim->'pbiCohorts') IS DISTINCT FROM 'array'
  OR jsonb_typeof(sim->'incidents') IS DISTINCT FROM 'array'
  OR jsonb_typeof(sim->'interventions') IS DISTINCT FROM 'array'
  OR (sim ? 'unfocusedInterventions' AND jsonb_typeof(sim->'unfocusedInterventions') IS DISTINCT FROM 'array')
  THEN RAISE EXCEPTION 'kq_bed_pbi_missing'; END IF;
 stage_day:=(sim->>'day')::int;
 -- The API catches up on the shared incident graph first. If it crosses the
 -- clock boundary before this locked write, never apply a retroactive removal.
 expected_day:=1+floor(public.kq_game_elapsed_seconds(origin,at_time,public.rpc_kq_incident_clock_cutover())/14400)::int;
 IF expected_day IS DISTINCT FROM stage_day THEN RAISE EXCEPTION 'kq_bed_plan_changed'; END IF;
 SELECT count(*)::int,min(i-1)::int INTO member_count,group_index
  FROM jsonb_array_elements(sim->'pbiCohorts') WITH ORDINALITY t(c,i)
  WHERE c->>'receipt'=release_key AND c->>'zoneId'=z;
 IF member_count<>1 THEN RAISE EXCEPTION 'kq_bed_pbi_missing'; END IF;
 group_state:=sim#>ARRAY['pbiCohorts',group_index::text];
 product:=group_state->>'code';
 IF group_state->'version' IS DISTINCT FROM '2'::jsonb OR group_state ? 'endedDay'
  OR (coalesce((group_state->>'energy')::int,0)<=0 AND coalesce((group_state->>'broodEnergy')::int,0)<=0)
  OR NOT EXISTS(SELECT FROM public.kq_care_interventions c WHERE c.user_id=p_user_id AND c.request_key=release_key::uuid
   AND c.run_id=r.id AND c.product_code=product)
  THEN RAISE EXCEPTION 'kq_bed_pbi_missing'; END IF;
 WITH local_receipts AS (
  SELECT x AS receipt FROM jsonb_array_elements(sim->'interventions') x
   WHERE EXISTS(SELECT FROM jsonb_array_elements(sim->'incidents') f WHERE f->>'zoneId'=z AND f->>'id'=x->>'incidentId')
  UNION ALL
  SELECT x FROM jsonb_array_elements(coalesce(sim->'unfocusedInterventions','[]')) x
   WHERE x#>>'{target,zoneId}'=z
 ), seen AS (
  SELECT receipt->>'effect' AS effect, receipt->>'action' AS action, receipt->'day' AS started
   FROM local_receipts WHERE lower(split_part(receipt->>'id',':',1))=release_key
 )
 SELECT count(*) FILTER(WHERE action=product AND started=group_state->'day' AND effect IN ('effective','contained','unmatched'))::int,
        coalesce(bool_or(effect='pending'),false) INTO linked_count,pending FROM seen;
 IF pending THEN RAISE EXCEPTION 'kq_bed_pbi_pending'; END IF;
 IF linked_count=0 THEN RAISE EXCEPTION 'kq_bed_pbi_missing'; END IF;
 group_state:=(group_state-'foodLimited')||jsonb_build_object(
   'energy',0,'endedDay',stage_day,'parentEndedDay',coalesce(group_state->'parentEndedDay',to_jsonb(stage_day)),
   'endReason','removed');
 IF group_state ? 'broodEnergy' THEN group_state:=jsonb_set(group_state,'{broodEnergy}','0'::jsonb); END IF;
 PERFORM public.kq_player_work_charge_at(p_user_id,.5,at_time);
 -- Preserve the locked state byte-for-byte outside this one cohort. The
 -- strictly newer revision rejects any incident settlement prepared earlier.
 UPDATE public.kq_runs target
 SET state=jsonb_set(target.state,ARRAY['incidentSimulation','pbiCohorts',group_index::text],group_state),
     updated_at=greatest(at_time,target.updated_at+interval '1 microsecond')
 WHERE target.user_id=p_user_id AND target.id=r.id AND target.updated_at=r.updated_at;
 IF NOT FOUND THEN RAISE EXCEPTION 'kq_bed_plan_changed'; END IF;
 UPDATE public.kq_living_beds SET revision=revision+1 WHERE user_id=p_user_id AND zone_id=z;
 INSERT INTO public.kq_medium_receipts VALUES(p_user_id,p_request_key,p_command);
 RETURN public.kq_medium_before_pbi_withdrawal(p_user_id,NULL,NULL);
END $$;

DO $apply$
DECLARE fn regprocedure:='public.kq_bed_log_receipt()'::regprocedure; body text;
 a text:=$a$  WHEN 'bed-relocate-fauna' THEN k:='relocate';$a$;
 b text:=$b$  WHEN 'bed-pbi-withdraw' THEN k:='relocate'; detail:='pbi';
  WHEN 'bed-relocate-fauna' THEN k:='relocate';$b$;
BEGIN
 body:=pg_get_functiondef(fn);
 IF position(b in body)>0 THEN RETURN; END IF;
 IF length(body)-length(replace(body,a,''))<>length(a) THEN RAISE EXCEPTION 'kq_bed_pbi_withdrawal_drift'; END IF;
 EXECUTE replace(body,a,b);
END $apply$;
REVOKE ALL ON FUNCTION public.kq_living_bed_snapshot_before_pbi_withdrawal(uuid),public.kq_living_bed_snapshot(uuid),
 public.kq_medium_before_pbi_withdrawal(uuid,uuid,jsonb),public.rpc_kq_medium(uuid,uuid,jsonb)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
