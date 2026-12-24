BEGIN;
SET LOCAL lock_timeout='5s';

-- A single private observation at a paid release. No change to old cohorts,
-- companion biomass, the mineral ledger, stock units or the intervention price.
CREATE OR REPLACE FUNCTION public.kq_orius_flowers_v1(
 r public.kq_runs,p_key uuid,sim jsonb,at_time timestamptz)
RETURNS jsonb LANGUAGE plpgsql SET search_path='' AS $$
DECLARE
 b public.kq_living_beds; idx int; cohort jsonb; projected jsonb; origin timestamptz;
BEGIN
 IF jsonb_typeof(sim->'pbiCohorts') IS DISTINCT FROM 'array' THEN RETURN sim; END IF;
 SELECT (i-1)::int,c INTO idx,cohort
 FROM jsonb_array_elements(sim->'pbiCohorts') WITH ORDINALITY AS releases(c,i)
 WHERE c->>'receipt'=p_key::text AND c->>'code'='CARE-ORIUS' AND c->>'zoneId'=r.warehouse_zone_id;
 IF NOT FOUND THEN RETURN sim; END IF;
 -- Never infer food from a placement request or from the primary crop's bloom.
 sim:=sim#-ARRAY['pbiCohorts',idx::text,'companionFlowers'];
 IF r.status IS DISTINCT FROM 'active' OR r.campaign_id IS NOT NULL OR at_time IS NULL
  OR r.state->>'cultureDead'='true' OR r.state->>'phase'='complete'
  OR r.state->'incidentVersion' IS DISTINCT FROM '1'::jsonb
  OR cohort->'version' IS DISTINCT FROM '2'::jsonb OR cohort ? 'endedDay'
  OR cohort->'pursuitVersion' IS DISTINCT FROM '1'::jsonb
  OR cohort->'day' IS DISTINCT FROM sim->'day' THEN RETURN sim; END IF;
 SELECT * INTO b FROM public.kq_living_beds bed
 WHERE bed.user_id=r.user_id AND bed.zone_id=r.warehouse_zone_id AND bed.active_run=r.id
  AND bed.companion_state IS NOT NULL AND (bed.companion_state->>'at')::timestamptz<=at_time
 FOR UPDATE;
 IF NOT FOUND OR coalesce(r.warehouse_water_at,r.started_at)>at_time THEN RETURN sim; END IF;
 SELECT coalesce(c.business_started_at,w.created_at) INTO origin FROM public.kq_equipment_wallets w
 LEFT JOIN public.kq_commerce_accounts c ON c.user_id=w.user_id WHERE w.user_id=r.user_id;
 -- A stale incident day cannot use today's flowers retroactively.
 IF origin IS NULL OR origin>at_time OR (sim->>'day')::int IS DISTINCT FROM
    1+floor(public.kq_game_elapsed_seconds(origin,at_time,public.rpc_kq_incident_clock_cutover())/14400)::int
 THEN RETURN sim; END IF;
 projected:=public.kq_bed_companion_project(b.companion_state,at_time,b);
 IF EXISTS(SELECT FROM jsonb_array_elements(projected->'plants') p
     WHERE p->>'stage'='flowering' AND (p->>'flowers')::int>0 AND (p->>'biomass')::int>0
      AND (p->>'plantedAt')::timestamptz<at_time AND p->>'container' IN ('bed','pot'))
 THEN
  sim:=jsonb_set(sim,ARRAY['pbiCohorts',idx::text,'companionFlowers'],'true'::jsonb);
 END IF;
 RETURN sim;
END $$;
REVOKE ALL ON FUNCTION public.kq_orius_flowers_v1(public.kq_runs,uuid,jsonb,timestamptz)
 FROM PUBLIC,anon,authenticated,service_role;

-- Both single-square and zone releases pass here. Replays have returned already.
-- Preserve the existing wallet/run locks and the one revision assigned by care.
DO $bind$
DECLARE
 fn regprocedure:='public.rpc_kq_apply_incident_care(uuid,uuid,text,uuid,timestamptz,jsonb,jsonb,integer)'::regprocedure;
 body text:=pg_get_functiondef(fn);
 anchor text:=$a$UPDATE public.kq_runs SET state=jsonb_set(state,'{incidentSimulation}',p_simulation,true)$a$;
BEGIN
 IF position('public.kq_orius_flowers_v1(' IN body)>0 THEN RETURN; END IF;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN
  RAISE EXCEPTION 'kq_orius_care_drift';
 END IF;
 EXECUTE replace(body,anchor,$p$IF p_product_code='CARE-ORIUS' THEN
  p_simulation:=public.kq_orius_flowers_v1(r,p_request_key,p_simulation,clock_timestamp());
 END IF;
 $p$||anchor);
END $bind$;
REVOKE ALL ON FUNCTION public.rpc_kq_apply_incident_care(uuid,uuid,text,uuid,timestamptz,jsonb,jsonb,integer)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_kq_apply_incident_care(uuid,uuid,text,uuid,timestamptz,jsonb,jsonb,integer)
 TO service_role;
COMMIT;
