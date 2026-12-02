BEGIN;

-- Jeu uniquement. Une dose conserve l'effet et le passage historiques.
-- Les doses supplémentaires prolongent légèrement la période de suivi.
-- L'eau reste déterminée par la surface desservie, comme pour les visites existantes.
ALTER TABLE public.kq_runs ADD COLUMN warehouse_nutrition_extra_minutes smallint NOT NULL DEFAULT 0
 CHECK(warehouse_nutrition_extra_minutes IN (0,30,60));

CREATE FUNCTION public.kq_station_nutrition_quote(p_user uuid,p_plan jsonb,p_command jsonb,p_at timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE
 station text:=p_command->>'stationId'; product text:=p_command->>'productCode'; zone text;
 need record; link public.kq_warehouse_irrigation_links%ROWTYPE; tank public.kq_warehouse_irrigation_tanks%ROWTYPE;
 issue text; q jsonb; stock_doses int:=0; hours numeric:=0;
BEGIN
 IF NOT coalesce(length(btrim(station)) BETWEEN 1 AND 80,false)
  OR p_command->>'kind' IS DISTINCT FROM 'nutrition' OR coalesce(p_command->>'actorId','player')<>'player'
  OR NOT coalesce(product IN ('WAREHOUSE-NUTRITION-BASE','WAREHOUSE-NUTRITION-SUPPLEMENT'),false)
  OR p_command->'inputDoses' IS DISTINCT FROM '1'::jsonb
  OR jsonb_typeof(p_command->'zoneIds') IS DISTINCT FROM 'array'
 THEN RAISE EXCEPTION 'kq_care_order_invalid'; END IF;
 zone:=p_command#>>'{zoneIds,0}';
 IF jsonb_array_length(p_command->'zoneIds')<>1 OR jsonb_typeof(p_command#>'{zoneIds,0}') IS DISTINCT FROM 'string'
  OR NOT coalesce(length(btrim(zone)) BETWEEN 1 AND 80,false)
 THEN RAISE EXCEPTION 'kq_care_order_invalid'; END IF;

 SELECT * INTO need FROM public.kq_warehouse_care_needs(p_user,p_at) n WHERE n.zone_id=zone;
 SELECT * INTO link FROM public.kq_warehouse_irrigation_links WHERE user_id=p_user AND station_id=station AND zone_id=zone;
 SELECT * INTO tank FROM public.kq_warehouse_irrigation_tanks WHERE user_id=p_user AND station_id=station;
 issue:=coalesce(
  CASE WHEN need.run_id IS NULL THEN 'Aucune culture active dans la zone.' END,
  public.kq_irrigation_link_reason(p_plan,link),
  CASE WHEN need.area>60 THEN 'Surface supérieure à la capacité de la cuve.' END,
  public.kq_irrigation_nutrition_reason(need.run_id,p_at,need.water),
  CASE WHEN EXISTS(SELECT FROM public.kq_warehouse_irrigation_cycles
    WHERE user_id=p_user AND (station_id=station OR zone_id=zone) AND NOT finished)
   THEN 'Un passage est déjà en attente.' END,
  CASE WHEN EXISTS(SELECT FROM public.kq_warehouse_cleaning_work
    WHERE user_id=p_user AND run_id=need.run_id AND step='nutrition' AND care_status IN ('queued','active'))
   THEN 'Un apport manuel est déjà prévu.' END);
 IF issue IS NULL THEN
  IF coalesce(tank.litres,0)>0 THEN
   issue:=coalesce(CASE WHEN tank.product_code IS DISTINCT FROM product
    THEN 'La cuve contient une autre recette. Choisis l’apport manuel.' END,
    public.kq_irrigation_pass_reason(p_plan,link,tank,'nutrition',need.area));
  ELSIF tank.kind='nutrition' THEN
   issue:='La cuve doit être rincée avant une nouvelle préparation. Choisis l’apport manuel.';
  ELSIF EXISTS(SELECT FROM public.kq_warehouse_irrigation_links
    WHERE user_id=p_user AND station_id=station AND program_kind IS NOT NULL) THEN
   issue:='Des programmes utilisent cette cuve commune. Choisis l’apport manuel pour cette zone.';
  ELSIF NOT EXISTS(SELECT FROM public.kq_supply_free(p_user,p_at) WHERE code=product AND NOT isempty(units)) THEN
   issue:='Stock libre insuffisant pour préparer la solution.';
  ELSE
   stock_doses:=1;
   IF NOT EXISTS(SELECT FROM public.kq_warehouse_injectors WHERE user_id=p_user AND station_id=station)
   THEN hours:=.5; END IF;
  END IF;
 END IF;
 q:=jsonb_build_object('kind','nutrition','inputDoses',stock_doses,
  'workHours',hours,'durationSeconds',CASE WHEN issue IS NULL THEN 14 ELSE 0 END,
  'preparedInputDoses',CASE WHEN issue IS NULL THEN 1 ELSE 0 END,
  'targets',jsonb_build_array(jsonb_build_object('zoneId',zone,'accepted',issue IS NULL,'reason',issue,
   'waterLitres',CASE WHEN issue IS NULL THEN need.area ELSE 0 END,'inputDoses',stock_doses,
   'maxInputDoses',CASE WHEN issue IS NULL THEN 1 ELSE 0 END)));
 RETURN q||jsonb_build_object('quoteKey',md5(jsonb_build_array(q,station,product,need.run_id,tank,link.geometry)::text));
END $$;

CREATE FUNCTION public.kq_station_nutrition_enqueue(p_user uuid,p_plan jsonb,p_command jsonb,p_request uuid,p_at timestamptz)
RETURNS void LANGUAGE plpgsql SET search_path='' AS $$
DECLARE q jsonb; issue text; station text:=p_command->>'stationId'; zone text:=p_command#>>'{zoneIds,0}';
BEGIN
 q:=public.kq_station_nutrition_quote(p_user,p_plan,p_command,p_at);
 IF p_command->>'expectedQuoteKey' IS DISTINCT FROM q->>'quoteKey' THEN RAISE EXCEPTION 'kq_care_order_quote_changed'; END IF;
 IF NOT (q#>>'{targets,0,accepted}')::boolean THEN RAISE EXCEPTION 'kq_care_order_no_targets'; END IF;
 IF (q->>'inputDoses')::int=1 THEN
  PERFORM public.kq_irrigation_command(p_user,p_plan,(p_command-'inputDoses'-'expectedQuoteKey')||'{"action":"fill"}'::jsonb,p_request,p_at);
 END IF;
 issue:=public.kq_irrigation_queue(p_user,p_plan,station,zone,'nutrition',p_at,false);
 IF issue IS NOT NULL THEN RAISE EXCEPTION 'kq_care_order_quote_changed'; END IF;
END $$;

CREATE FUNCTION public.kq_manual_nutrition_quote(p_user uuid,p_plan jsonb,p_command jsonb,p_at timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE
 q jsonb; target jsonb; entry jsonb; product text:=p_command->>'productCode';
 asked numeric; free_units int8multirange; selected_units int8multirange; dose_limit int; issue text;
BEGIN
 IF p_command ? 'stationId' THEN RETURN public.kq_station_nutrition_quote(p_user,p_plan,p_command,p_at); END IF;
 q:=public.kq_warehouse_care_quote(p_user,p_plan,p_command->>'kind',p_command->'zoneIds',p_at,product);
 IF NOT p_command ? 'inputDoses' THEN RETURN q; END IF;
 IF p_command->>'kind' IS DISTINCT FROM 'nutrition' OR product IS NULL
  OR jsonb_array_length(p_command->'zoneIds')<>1
  OR jsonb_typeof(p_command->'inputDoses') IS DISTINCT FROM 'number'
 THEN RAISE EXCEPTION 'kq_care_order_invalid'; END IF;
 asked:=(p_command->>'inputDoses')::numeric;
 IF asked NOT BETWEEN 1 AND 3 OR mod(asked,1)<>0 THEN RAISE EXCEPTION 'kq_care_order_invalid'; END IF;

 target:=q#>'{targets,0}';
 entry:=q#>'{accepted,0}';
 SELECT units INTO free_units FROM public.kq_supply_free(p_user,p_at) WHERE code=product;
 dose_limit:=least(3,(target->>'waterLitres')::int,coalesce(public.kq_supply_count(free_units),0));
 issue:=target->>'reason';
 IF issue IS NULL AND EXISTS(SELECT FROM public.kq_warehouse_irrigation_cycles
  WHERE user_id=p_user AND run_id=(entry->>'runId')::uuid AND kind='nutrition' AND NOT finished)
 THEN issue:='Un apport par le réseau est déjà prévu.'; END IF;
 IF issue IS NULL AND asked>dose_limit THEN
  issue:=CASE WHEN asked>(target->>'waterLitres')::int THEN 'Quantité trop élevée pour cette surface.'
    ELSE 'Le stock libre ne couvre pas cette quantité.' END;
 END IF;

 IF issue IS NULL THEN
  selected_units:=public.kq_supply_first(free_units,asked::int);
  entry:=entry||jsonb_build_object('units',selected_units::text);
  target:=target||jsonb_build_object('inputDoses',asked,'maxInputDoses',dose_limit);
  q:=q||jsonb_build_object('inputDoses',asked,'accepted',jsonb_build_array(entry),'targets',jsonb_build_array(target));
 ELSE
  target:=target||jsonb_build_object('accepted',false,'reason',issue,'inputDoses',0,'maxInputDoses',dose_limit);
  q:=q||jsonb_build_object('inputDoses',0,'accepted','[]'::jsonb,'targets',jsonb_build_array(target),
   'workHours',0,'durationSeconds',0);
 END IF;
 RETURN q||jsonb_build_object('quoteKey',md5(jsonb_build_array(q,asked)::text));
END $$;

CREATE OR REPLACE FUNCTION public.kq_warehouse_care_complete_input(p_user uuid,p_work public.kq_warehouse_cleaning_work)
RETURNS void LANGUAGE plpgsql SET search_path='' AS $$
DECLARE units int8multirange:=p_work.input_units; doses int; need record;
BEGIN
 IF isempty(units) THEN
  SELECT public.kq_supply_first(held_units,1) INTO units FROM public.kq_warehouse_run_inputs
  WHERE run_id=p_work.run_id AND code=p_work.nutrition_product AND reserved>0;
  IF coalesce(public.kq_supply_count(units),0)<>1 THEN RAISE EXCEPTION 'kq_preparation_reserved'; END IF;
  UPDATE public.kq_warehouse_run_inputs SET reserved=reserved-1,held_units=held_units-units
   WHERE run_id=p_work.run_id AND code=p_work.nutrition_product;
 END IF;
 doses:=public.kq_supply_count(units);
 UPDATE public.kq_warehouse_input_stock SET quantity=quantity-doses,remaining_units=remaining_units-units
 WHERE user_id=p_user AND code=p_work.nutrition_product AND quantity>=doses AND remaining_units @> units;
 IF NOT FOUND THEN RAISE EXCEPTION 'kq_preparation_stock'; END IF;
 UPDATE public.kq_runs SET warehouse_nutrition_at=p_work.ends_at,warehouse_nutrition_product=p_work.nutrition_product,
  warehouse_nutrition_extra_minutes=30*(doses-1)
 WHERE id=p_work.run_id AND user_id=p_user AND status='active';
 IF NOT FOUND THEN RAISE EXCEPTION 'kq_preparation_run'; END IF;
 SELECT * INTO need FROM public.kq_warehouse_care_needs(p_user,p_work.ends_at) n WHERE n.run_id=p_work.run_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'kq_preparation_run'; END IF;
 PERFORM public.kq_warehouse_care_apply_water(p_work.run_id,p_work.ends_at,need.water,need.target,need.area,need.area);
END $$;

CREATE OR REPLACE FUNCTION public.kq_irrigation_nutrition_recent(p_run uuid,p_at timestamptz) RETURNS boolean
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT coalesce((SELECT warehouse_nutrition_at>p_at-interval '4 hours'
  -make_interval(mins=>warehouse_nutrition_extra_minutes) FROM public.kq_runs WHERE id=p_run),false);
$$;

DO $migration$
DECLARE body text; edit record;
BEGIN
 FOR edit IN SELECT * FROM (VALUES
  ('public.kq_irrigation_actor_quote(uuid,jsonb,jsonb,timestamptz)'::regprocedure,
   $old$public.kq_warehouse_care_quote(p_user,plan,cmd->>'kind',cmd->'zoneIds',at_time,cmd->>'productCode')$old$,
   $new$public.kq_manual_nutrition_quote(p_user,plan,cmd,at_time)$new$),
  ('public.kq_irrigation_manual_history()'::regprocedure,
   $old$CASE WHEN NEW.step='nutrition' AND NEW.care_status='completed' THEN 1 ELSE 0 END$old$,
   $new$CASE WHEN NEW.step='nutrition' AND NEW.care_status='completed'
    THEN greatest(1,public.kq_supply_count(NEW.input_units))::int ELSE 0 END$new$),
  ('public.kq_warehouse_station_water_settle(uuid,jsonb,timestamptz)'::regprocedure,
   $old$warehouse_nutrition_product=tank.product_code WHERE id=event.run_id$old$,
   $new$warehouse_nutrition_product=tank.product_code,warehouse_nutrition_extra_minutes=0 WHERE id=event.run_id$new$),
  ('public.rpc_kq_warehouse_care_orders(uuid,jsonb)'::regprocedure,
   $old$'fill','flush','cycle','program','station') THEN$old$,
   $new$'fill','flush','cycle','program','station') OR (action='enqueue' AND p_command ? 'stationId') THEN$new$),
  ('public.rpc_kq_warehouse_care_orders(uuid,jsonb)'::regprocedure,
   $old$PERFORM public.kq_irrigation_command(p_user_id,plan,p_command,request,at);$old$,
   $new$IF action='enqueue' THEN
    PERFORM public.kq_station_nutrition_enqueue(p_user_id,plan,p_command,request,at);
   ELSE
    PERFORM public.kq_irrigation_command(p_user_id,plan,p_command,request,at);
   END IF;$new$)
 ) edits(target,before_text,after_text) LOOP
  body:=replace(pg_get_functiondef(edit.target),chr(13),'');
  IF length(body)-length(replace(body,edit.before_text,''))<>length(edit.before_text)
   THEN RAISE EXCEPTION 'manual nutrition dosage migration drift in %', edit.target; END IF;
  EXECUTE replace(body,edit.before_text,edit.after_text);
 END LOOP;
END $migration$;

REVOKE ALL ON FUNCTION public.kq_manual_nutrition_quote(uuid,jsonb,jsonb,timestamptz),
 public.kq_station_nutrition_quote(uuid,jsonb,jsonb,timestamptz),
 public.kq_station_nutrition_enqueue(uuid,jsonb,jsonb,uuid,timestamptz)
 FROM PUBLIC,anon,authenticated,service_role;

COMMIT;
