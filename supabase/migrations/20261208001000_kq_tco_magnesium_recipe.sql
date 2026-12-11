BEGIN;
ALTER TABLE public.kq_tco_batches ADD COLUMN mineral_recipe text,
 ADD CONSTRAINT kq_tco_mineral_recipe_limit CHECK(mineral_recipe IS NULL OR (mineral_recipe='magnesium-v1' AND volume_ml=2000));

-- Only queue the existing Epsom gameplay intervention. The incident engine
-- remains the sole authority on reduction, salt pressure and permanent losses.
CREATE FUNCTION public.kq_tco_magnesium_events(sim jsonb,request_key uuid) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE list jsonb:=sim->'interventions'; item jsonb; seq int; d int;
BEGIN
 IF jsonb_typeof(list) IS DISTINCT FROM 'array' OR jsonb_typeof(sim->'incidents') IS DISTINCT FROM 'array'
  OR jsonb_typeof(sim->'day') IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'kq_tco_incident'; END IF;
 d:=(sim->>'day')::int;
 seq:=jsonb_array_length(list)+jsonb_array_length(coalesce(sim->'unfocusedInterventions','[]'::jsonb));
 FOR item IN SELECT i FROM jsonb_array_elements(sim->'incidents') i WHERE i->>'cause' IN ('MAGNESIUM','SALTS')
  AND (i->>'pressure')::int>0 AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(list) e
    WHERE e->>'incidentId'=i->>'id' AND e->>'effect'='pending') LOOP
  IF seq>=4096 THEN RAISE EXCEPTION 'kq_tco_incident'; END IF;
  list:=list||jsonb_build_array(jsonb_build_object('id','tco:'||request_key::text||':'||(item->>'id'),
   'incidentId',item->>'id','action','CARE-TERRALBA-EPSOM','day',d,'dueDay',d+1,'order',seq,'effect','pending'));
  seq:=seq+1;
 END LOOP;
 RETURN jsonb_set(sim,'{interventions}',list,false);
END $$;

ALTER FUNCTION public.rpc_kq_tco(uuid,uuid,jsonb) RENAME TO kq_tco_before_mineral;
CREATE FUNCTION public.rpc_kq_tco(p_user_id uuid,p_request_key uuid DEFAULT NULL,p_command jsonb DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE act text:=p_command->>'action'; recipe text:=p_command->>'recipe';
 prior boolean:=false; label text; dose int:=2; pieces int8multirange;
 base jsonb; applied jsonb; run_row public.kq_runs%rowtype; previous jsonb; next_sim jsonb; target_run uuid;
BEGIN
 IF p_user_id IS NULL THEN RAISE EXCEPTION 'kq_tco_invalid'; END IF;
 IF p_request_key IS NOT NULL THEN
  PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
  SELECT EXISTS(SELECT FROM public.kq_tco_receipts WHERE user_id=p_user_id AND id=p_request_key) INTO prior;
 END IF;
 IF NOT prior AND act='brew' AND recipe IS NOT NULL
  AND (recipe<>'magnesium-v1' OR p_command->'volumeMl' IS DISTINCT FROM '2000'::jsonb) THEN
   RAISE EXCEPTION 'kq_tco_recipe';
 END IF;
 -- The original function enforces setup, expiry, work, water and volume.
 -- Later failures roll back original writes and the matching receipt.
 base:=public.kq_tco_before_mineral(p_user_id,p_request_key,p_command);
 IF base IS NULL THEN RETURN NULL; END IF;
 IF NOT prior AND act='brew' AND recipe='magnesium-v1' THEN
  SELECT public.kq_supply_first(f.units,dose) INTO pieces FROM public.kq_supply_free(p_user_id) f WHERE f.code='CARE-TERRALBA-EPSOM';
  IF pieces IS NULL OR public.kq_supply_count(pieces)<>dose THEN RAISE EXCEPTION 'kq_tco_mineral_stock'; END IF;
  UPDATE public.kq_warehouse_input_stock SET quantity=quantity-dose,remaining_units=remaining_units-pieces
   WHERE user_id=p_user_id AND code='CARE-TERRALBA-EPSOM' AND quantity>=dose AND remaining_units @> pieces;
  IF NOT FOUND THEN RAISE EXCEPTION 'kq_tco_mineral_stock'; END IF;
  UPDATE public.kq_tco_batches SET mineral_recipe=recipe,recipe_version=2 WHERE user_id=p_user_id AND id=p_request_key;
 END IF;
 IF NOT prior AND act='apply' THEN
  applied:=base->'result';
  SELECT b.mineral_recipe INTO label FROM public.kq_tco_batches b WHERE b.user_id=p_user_id AND b.id=(applied->>'lotId')::uuid;
  IF label='magnesium-v1' THEN
   IF applied->'appliedMl' IS DISTINCT FROM '1000'::jsonb THEN RAISE EXCEPTION 'kq_tco_mineral_volume'; END IF;
   target_run:=(applied->>'runId')::uuid;
   SELECT * INTO run_row FROM public.kq_runs WHERE id=target_run AND user_id=p_user_id AND status='active'
     AND campaign_id IS NULL AND state->'incidentVersion'='1'::jsonb AND state->>'phase'<>'complete'
     AND (state->>'stageIndex')::int<5 FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION 'kq_tco_incident'; END IF;
   previous:=run_row.state->'incidentSimulation';
   next_sim:=public.kq_tco_magnesium_events(previous,p_request_key);
   IF NOT public.kq_incident_simulation_valid(next_sim,previous) THEN RAISE EXCEPTION 'kq_tco_incident'; END IF;
   IF next_sim IS DISTINCT FROM previous THEN
    UPDATE public.kq_runs SET state=jsonb_set(state,'{incidentSimulation}',next_sim,false),
     updated_at=greatest(clock_timestamp(),updated_at+interval '1 microsecond')
     WHERE id=run_row.id AND user_id=p_user_id;
   END IF;
   applied:=applied||jsonb_build_object('recipe',label);
   UPDATE public.kq_tco_receipts SET result=applied
    WHERE user_id=p_user_id AND id=p_request_key;
   base:=jsonb_set(base,'{result}',applied);
   base:=jsonb_set(base,'{history,0}',applied);
  END IF;
 END IF;
 RETURN base||jsonb_build_object('freeEpsomPortions',coalesce(
   (SELECT public.kq_supply_count(f.units) FROM public.kq_supply_free(p_user_id) f WHERE f.code='CARE-TERRALBA-EPSOM'),0),
  'batches',coalesce((SELECT jsonb_agg(r.value||jsonb_build_object('recipe',b.mineral_recipe) ORDER BY r.pos)
    FROM jsonb_array_elements(base->'batches') WITH ORDINALITY AS r(value,pos)
    LEFT JOIN public.kq_tco_batches b ON b.user_id=p_user_id AND b.id=(r.value->>'id')::uuid),'[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.kq_tco_magnesium_events(jsonb,uuid),public.kq_tco_before_mineral(uuid,uuid,jsonb),
 public.rpc_kq_tco(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_tco(uuid,uuid,jsonb) TO service_role;
COMMIT;
