BEGIN;
SET LOCAL lock_timeout='5s';

-- Keep the existing projector as the one source of growth, funding and
-- senescence. Its public signature always starts from the persisted history.
-- Only the mineral settlement may provide a private, earlier rest snapshot.
DO $migration$
DECLARE
 body text;
 needle text:=$old$  SELECT * INTO habitat FROM public.kq_bed_habitat_history WHERE user_id=b.user_id AND zone_id=b.zone_id;
  has_habitat:=FOUND;$old$;
BEGIN
 SELECT prosrc INTO STRICT body FROM pg_proc WHERE oid=
  'public.kq_bed_companion_project(jsonb,timestamptz,public.kq_living_beds)'::regprocedure;
 IF length(body)-length(replace(body,needle,''))<>length(needle)
  OR position('public.kq_companion_funding_v2(' IN body)=0
  OR position('public.kq_bed_rest_project(habitat,b,sample_at)' IN body)=0 THEN
  RAISE EXCEPTION 'kq_rest_companion_projector_drift';
 END IF;
 body:=replace(body,needle,$new$  IF prior_h.user_id=b.user_id AND prior_h.zone_id=b.zone_id AND prior_h.closed_at IS NOT NULL THEN
   habitat:=prior_h;
   has_habitat:=true;
  ELSE
$new$||needle||E'\n  END IF;');
 EXECUTE format($ddl$CREATE FUNCTION public.kq_bed_companion_project_from_v1(
  state jsonb,p_at timestamptz,b public.kq_living_beds,prior_h public.kq_bed_habitat_history)
  RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path='' AS %L$ddl$,body);
END $migration$;

REVOKE ALL ON FUNCTION public.kq_bed_companion_project_from_v1(jsonb,timestamptz,public.kq_living_beds,public.kq_bed_habitat_history)
 FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.kq_bed_companion_project(
 state jsonb,p_at timestamptz,b public.kq_living_beds DEFAULT NULL)
RETURNS jsonb LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT public.kq_bed_companion_project_from_v1(state,p_at,b,NULL)
$$;

-- The bed row is already locked by the settlement. Retain only the part of
-- habitat history independent of the mutable local bed. Before physical_at
-- the litter source in kq_bed_feed cannot be due. At equality it CAN be due,
-- so never reuse that slot. Project the suffix on a copy for each receipt.
-- Leave the absorbing drought tail intact, including its grouped life steps.
DO $migration$
DECLARE
 fn regprocedure:='public.kq_settle_companion_minerals_v1(uuid,text,timestamptz,integer,uuid)'::regprocedure;
 body text:=pg_get_functiondef(fn);
 needle text;
 replacement text;
BEGIN
 FOR needle,replacement IN SELECT * FROM (VALUES
 ('WHILE used<p_limit LOOP',$new$<<mineral_batch>>
 DECLARE
  base_h public.kq_bed_habitat_history; prior_h public.kq_bed_habitat_history;
  candidate_h public.kq_bed_habitat_history; current_h public.kq_bed_habitat_history;
  rest_start timestamptz; next_sample timestamptz; stop_prefix boolean:=false; needs_history boolean;
 BEGIN
 WHILE used<p_limit LOOP$new$),
 ('state_after:=public.kq_bed_companion_project(b.companion_state,t,b);',$new$IF needs_history IS NULL THEN
    -- No plant is introduced or moved by settlement. An empty bed or
    -- pots alone cannot start producing ground litter during this call.
    needs_history:=p_run IS NULL AND p_limit>1 AND (
     coalesce((b.companion_state->>'fresh')::int,0)>0 OR coalesce((b.companion_state->>'fragments')::int,0)>0 OR
     EXISTS(SELECT FROM jsonb_array_elements(b.companion_state->'plants') plant WHERE plant->>'container'='bed'));
   END IF;
   IF needs_history THEN
    SELECT * INTO current_h FROM public.kq_bed_habitat_history
     WHERE user_id=p_user AND zone_id=p_zone AND closed_at IS NOT NULL;
    IF current_h IS DISTINCT FROM base_h THEN
     base_h:=current_h;
     prior_h:=base_h;
     rest_start:=coalesce(base_h.rest_anchor_at,base_h.closed_at);
     stop_prefix:=false;
    END IF;
    WHILE NOT stop_prefix AND prior_h.water_last>0 LOOP
     next_sample:=public.kq_game_elapsed_deadline(rest_start,
      (prior_h.rest_slot+1-prior_h.rest_anchor_slot)*21600::numeric,clock_cut);
     EXIT WHEN next_sample IS NULL OR next_sample>=physical_at;
     candidate_h:=public.kq_bed_rest_project(prior_h,b,next_sample);
     IF candidate_h.water_last IS NULL OR candidate_h.water_last=0
       OR candidate_h.rest_slot IS DISTINCT FROM prior_h.rest_slot+1 THEN
      stop_prefix:=true;
      EXIT;
     END IF;
     prior_h:=candidate_h;
    END LOOP;
    state_after:=public.kq_bed_companion_project_from_v1(b.companion_state,t,b,prior_h);
   ELSE
    state_after:=public.kq_bed_companion_project_from_v1(b.companion_state,t,b,NULL);
   END IF;$new$),
 ($old$END LOOP;
 IF used>0 THEN$old$,$new$END LOOP;
 END mineral_batch;
 IF used>0 THEN$new$)
 ) changes(needle,replacement) LOOP
  IF length(body)-length(replace(body,needle,''))<>length(needle) THEN
   RAISE EXCEPTION 'kq_rest_settlement_drift: %',needle;
  END IF;
  body:=replace(body,needle,replacement);
 END LOOP;
 EXECUTE body;
END $migration$;
REVOKE ALL ON FUNCTION
 public.kq_bed_companion_project(jsonb,timestamptz,public.kq_living_beds),
 public.kq_settle_companion_minerals_v1(uuid,text,timestamptz,integer,uuid)
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
