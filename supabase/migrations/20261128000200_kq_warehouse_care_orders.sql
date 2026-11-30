BEGIN;

-- Active interventions share the existing warehouse work register and actor checks.
-- A queued assignment has no time slot until the player and saved route are available.
ALTER TABLE public.kq_warehouse_cleaning_work
 DROP CONSTRAINT kq_warehouse_cleaning_work_step_check,
 ALTER COLUMN starts_at DROP NOT NULL,
 ALTER COLUMN ends_at DROP NOT NULL,
 ADD COLUMN run_id uuid REFERENCES public.kq_runs(id) ON DELETE CASCADE,
 ADD COLUMN zone_id text,
 ADD COLUMN order_id uuid,
 ADD COLUMN position bigint,
 ADD COLUMN queued_at timestamptz,
 ADD COLUMN care_status text CHECK(care_status IN ('queued','active','completed','blocked','cancelled')),
 ADD COLUMN works_at timestamptz,
 ADD COLUMN water_target integer CHECK(water_target BETWEEN 55 AND 90),
 ADD COLUMN reason text,
 ADD COLUMN input_units int8multirange NOT NULL DEFAULT '{}',
 ADD CONSTRAINT kq_warehouse_work_kind CHECK(
  (step IN ('vacuum','mop') AND starts_at IS NOT NULL AND ends_at IS NOT NULL AND care_status IS NULL)
  OR (step IN ('water','nutrition') AND run_id IS NOT NULL AND zone_id IS NOT NULL
    AND order_id IS NOT NULL AND position IS NOT NULL AND queued_at IS NOT NULL AND care_status IS NOT NULL));
CREATE UNIQUE INDEX kq_warehouse_one_active_care ON public.kq_warehouse_cleaning_work(user_id)
 WHERE care_status='active';
CREATE UNIQUE INDEX kq_warehouse_one_pending_care_per_kind ON public.kq_warehouse_cleaning_work(user_id,run_id,step)
 WHERE care_status IN ('queued','active');
CREATE INDEX kq_warehouse_care_queue ON public.kq_warehouse_cleaning_work(user_id,position) WHERE care_status='queued';

-- These columns survive regular game-state transitions and do not rewrite old saves.
ALTER TABLE public.kq_runs
 ADD COLUMN warehouse_water_at timestamptz,
 ADD COLUMN warehouse_water_percent numeric,
 ADD COLUMN warehouse_water_target integer CHECK(warehouse_water_target BETWEEN 55 AND 90),
 ADD CONSTRAINT kq_warehouse_water_anchor CHECK(
  (warehouse_water_at IS NULL AND warehouse_water_percent IS NULL)
  OR (warehouse_water_at IS NOT NULL AND warehouse_water_percent BETWEEN 0 AND 100));

ALTER TABLE public.kq_warehouse_irrigation_programs
 DROP CONSTRAINT kq_warehouse_irrigation_programs_pkey,
 ADD COLUMN program_kind text NOT NULL DEFAULT 'preparation',
 ADD COLUMN care_run_id uuid REFERENCES public.kq_runs(id) ON DELETE CASCADE,
 ADD COLUMN next_care_at timestamptz,
 ADD PRIMARY KEY(user_id,station_id,zone_id,program_kind),
 ADD CONSTRAINT kq_warehouse_program_kind CHECK(
  (program_kind='preparation' AND care_run_id IS NULL AND next_care_at IS NULL)
  OR (program_kind='water' AND care_run_id IS NOT NULL AND next_care_at IS NOT NULL));

CREATE FUNCTION pg_temp.kq_care_patch(p_target regprocedure,p_anchor text,p_change text) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE body text:=pg_get_functiondef(p_target);
BEGIN
 IF (length(body)-length(replace(body,p_anchor,'')))/length(p_anchor)<>1
 THEN RAISE EXCEPTION 'warehouse_care_migration_drift: %',p_target; END IF;
 EXECUTE replace(body,p_anchor,p_change);
END $$;

-- Sowing keeps using its original nutrition programs. The live-care water
-- schedule uses the same register and never transfers nutrition at sowing.
SELECT pg_temp.kq_care_patch('public.kq_warehouse_live_programs(uuid,jsonb,jsonb,timestamptz)',
 'WHERE p.user_id=p_user AND p.starts_at<=p_at',
 'WHERE p.user_id=p_user AND p.program_kind=''preparation'' AND p.starts_at<=p_at');
SELECT pg_temp.kq_care_patch('public.kq_warehouse_clear_moved_programs()',
 'WHERE p.user_id=NEW.user_id AND p.expires_at>now()',
 'WHERE p.user_id=NEW.user_id AND p.program_kind=''preparation'' AND p.expires_at>now()');
SELECT pg_temp.kq_care_patch('public.kq_warehouse_prepare_irrigation(uuid,text,text,jsonb,jsonb,timestamptz)',
 'WHERE user_id=p_user AND station_id=p_station AND zone_id=p_zone;',
 'WHERE user_id=p_user AND station_id=p_station AND zone_id=p_zone AND program_kind=''preparation'';');
SELECT pg_temp.kq_care_patch('public.kq_warehouse_launch_preparations(uuid,uuid,uuid[],jsonb,text)',
 'DELETE FROM public.kq_warehouse_irrigation_programs WHERE user_id=p_user AND zone_id=zone;',
 'DELETE FROM public.kq_warehouse_irrigation_programs WHERE user_id=p_user AND zone_id=zone AND program_kind=''preparation'';');
SELECT pg_temp.kq_care_patch('public.kq_supply_hold_program()',
 ' SELECT jsonb_object_agg(q.key,public.kq_supply_first(f.units,q.value::bigint)::text) INTO NEW.held_units',
 E' IF NEW.program_kind=''water'' THEN RETURN NEW; END IF;\n SELECT jsonb_object_agg(q.key,public.kq_supply_first(f.units,q.value::bigint)::text) INTO NEW.held_units');
SELECT pg_temp.kq_care_patch('public.kq_supply_free(uuid,timestamptz)',
 'SELECT i.code,i.held_units FROM public.kq_warehouse_run_inputs i',
 $change$SELECT 'WAREHOUSE-NUTRITION-BASE'::text AS code,w.input_units AS held_units FROM public.kq_warehouse_cleaning_work w
    JOIN public.kq_supply_runs(p_user) r ON r.run_id=w.run_id AND r.live
    WHERE w.user_id=p_user AND w.step='nutrition' AND w.care_status IN ('queued','active')
  UNION ALL
  SELECT i.code,i.held_units FROM public.kq_warehouse_run_inputs i$change$);
SELECT pg_temp.kq_care_patch('public.kq_warehouse_consume_inputs(uuid,uuid,jsonb)',
 'SELECT * INTO STRICT eligibility FROM public.kq_supply_run_stock(p_user) WHERE run_id=p_run AND code=item.key;',
 $change$IF item.key='WAREHOUSE-NUTRITION-BASE' AND EXISTS(
   SELECT 1 FROM public.kq_warehouse_cleaning_work w WHERE w.user_id=p_user AND w.run_id=p_run
    AND w.step='nutrition' AND w.care_status IN ('queued','active')
 ) THEN RAISE EXCEPTION 'kq_preparation_reserved'; END IF;
 SELECT * INTO STRICT eligibility FROM public.kq_supply_run_stock(p_user) WHERE run_id=p_run AND code=item.key;$change$);

-- Amounts and intervals are game rules. Water is drawn with the player's
-- starter watering can. A long absence caps the deficit and causes no loss.
CREATE FUNCTION public.kq_warehouse_care_rules() RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT '{"initial":66,"target":75,"minimum":28,"watchGap":8,"careGap":15,
          "stagePointsPerHour":[5,7,9,10,8],"walkMetersPerSecond":1.40,"workSeconds":13,
          "workHours":0.5,"firstStationSeconds":30,"stationMinutes":60}'::jsonb;
$$;

-- The saved layout determines an unobstructed route from the entrance apron
-- to a work point. The half-metre lattice matches the floor's collision radius.
CREATE FUNCTION public.kq_warehouse_zone_walk_distance(p_plan jsonb,p_zone text) RETURNS numeric
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE
 cols int:=coalesce((p_plan#>>'{floor,columns}')::int,40);
 rows int:=coalesce((p_plan#>>'{floor,rows}')::int,25);
 stride int:=cols*2+3; height int:=rows*2+3;
 cells integer[]; queue integer[]:='{}'; cursor_pos int:=1;
 zone jsonb; block record; node int; pivot int; gx int; gy int; neighbor int;
 left_edge int; right_edge int; top_edge int; bottom_edge int;
BEGIN
 SELECT value INTO zone FROM jsonb_array_elements(p_plan->'zones') WHERE value->>'id'=p_zone AND value->'active'='true'::jsonb;
 IF zone IS NULL OR cols NOT BETWEEN 1 AND 40 OR rows NOT BETWEEN 1 AND 25 THEN RETURN NULL; END IF;
 cells:=array_fill(0,ARRAY[stride*height]);
 FOR block IN
  SELECT (z->>'x')::numeric x,(z->>'y')::numeric y,(z->>'width')::numeric w,(z->>'height')::numeric h
   FROM jsonb_array_elements((p_plan->'zones')||coalesce(p_plan->'serviceZones','[]'::jsonb)) z
  UNION ALL
  SELECT (s->>'x')::numeric,(s->>'y')::numeric,1,1 FROM jsonb_array_elements(
   coalesce(p_plan->'stationPlacements','[]'::jsonb)||coalesce(p_plan->'handlingPlacements','[]'::jsonb)) s
   WHERE s->>'code' IS DISTINCT FROM 'SIM-HYGIENE-03'
  UNION ALL
  SELECT (w->>'x')::numeric+CASE WHEN w->>'axis'='x' THEN 0 ELSE .44 END,
   (w->>'y')::numeric+CASE WHEN w->>'axis'='x' THEN .44 ELSE 0 END,
   CASE WHEN w->>'axis'='x' THEN (w->>'length')::numeric ELSE .12 END,
   CASE WHEN w->>'axis'='x' THEN .12 ELSE (w->>'length')::numeric END
   FROM jsonb_array_elements(coalesce(p_plan->'partitions','[]'::jsonb)) w
 LOOP
  FOR gy IN greatest(0,ceil(2*(block.y+.28))::int)..least(height-1,floor(2*(block.y+block.h+.72))::int) LOOP
   FOR gx IN greatest(0,ceil(2*(block.x+.28))::int)..least(stride-1,floor(2*(block.x+block.w+.72))::int) LOOP
    cells[gy*stride+gx+1]:=1;
   END LOOP;
  END LOOP;
 END LOOP;
 left_edge:=(zone->>'x')::int*2; right_edge:=left_edge+(zone->>'width')::int*2+2;
 top_edge:=(zone->>'y')::int*2; bottom_edge:=top_edge+(zone->>'height')::int*2+2;
 pivot:=(height-1)*stride+cols+2;
 IF cells[pivot]=1 THEN RETURN NULL; END IF;
 cells[pivot]:=2; queue:=array_append(queue,pivot);
 WHILE cursor_pos<=cardinality(queue) LOOP
  node:=queue[cursor_pos]; cursor_pos:=cursor_pos+1;
  gx:=(node-1)%stride; gy:=(node-1)/stride;
  IF (gx IN (left_edge,right_edge) AND gy BETWEEN top_edge+1 AND bottom_edge-1)
    OR (gy IN (top_edge,bottom_edge) AND gx BETWEEN left_edge+1 AND right_edge-1)
  THEN RETURN (cells[node]-2)*.5+.2; END IF;
  FOREACH neighbor IN ARRAY ARRAY[
   CASE WHEN gx>0 THEN node-1 END,CASE WHEN gx<stride-1 THEN node+1 END,
   CASE WHEN gy>0 THEN node-stride END,CASE WHEN gy<height-1 THEN node+stride END] LOOP
   IF cells[neighbor]=0 THEN
    cells[neighbor]:=cells[node]+1; queue:=array_append(queue,neighbor);
   END IF;
  END LOOP;
 END LOOP;
 RETURN NULL;
END $$;

CREATE FUNCTION public.kq_warehouse_zone_work_access(p_plan jsonb,p_zone text) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT public.kq_warehouse_zone_walk_distance(p_plan,p_zone) IS NOT NULL;
$$;

-- The entrance is a known reachable waypoint. The sum of two routes via
-- that waypoint provides an upper estimate for a leg between work points.
CREATE FUNCTION public.kq_warehouse_care_travel_seconds(p_plan jsonb,p_zone text,p_previous text) RETURNS int
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE WHEN p_previous=p_zone THEN 2 ELSE greatest(2,ceil((public.kq_warehouse_zone_walk_distance(p_plan,p_zone)
  +coalesce(public.kq_warehouse_zone_walk_distance(p_plan,p_previous),0))
  /(public.kq_warehouse_care_rules()->>'walkMetersPerSecond')::numeric))::int END;
$$;

CREATE FUNCTION public.kq_warehouse_water_percent(p_level numeric,p_anchor timestamptz,p_stage int,p_at timestamptz) RETURNS numeric
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT greatest((rules->>'minimum')::int, coalesce(p_level,(rules->>'initial')::numeric)
  - greatest(0,extract(epoch FROM p_at-p_anchor))/3600
    * (rules->'stagePointsPerHour'->>least(4,greatest(p_stage,0)))::numeric)
 FROM public.kq_warehouse_care_rules() rules;
$$;

CREATE FUNCTION public.kq_warehouse_care_needs(p_user uuid,p_at timestamptz)
RETURNS TABLE(run_id uuid,zone_id text,area int,water int,target int,nutrition_available bigint,nutrition_units int8multirange)
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT r.id,r.warehouse_zone_id,coalesce((r.state#>>'{warehouse,activeAreaM2}')::int,1),
  round(public.kq_warehouse_water_percent(r.warehouse_water_percent,coalesce(r.warehouse_water_at,r.started_at),
   coalesce((leader.state->>'stageIndex')::int,0),p_at))::int,
  coalesce(r.warehouse_water_target,(public.kq_warehouse_care_rules()->>'target')::int),coalesce(stock.available,0),
  CASE WHEN stock.reserved>0 THEN '{}'::int8multirange ELSE coalesce(stock.shared_units,'{}') END
 FROM public.kq_runs r
 JOIN public.kq_runs leader ON leader.user_id=r.user_id AND
  (leader.id=r.id AND r.campaign_id IS NULL OR leader.campaign_id=r.campaign_id AND leader.id::text=leader.state#>>'{campaign,leaderRunId}')
 LEFT JOIN public.kq_supply_run_stock(p_user) stock ON stock.run_id=r.id AND stock.code='WAREHOUSE-NUTRITION-BASE'
 WHERE r.user_id=p_user AND r.warehouse_zone_id IS NOT NULL AND r.status='active' AND leader.status='active'
  AND leader.state->'cultureDead' IS DISTINCT FROM 'true'::jsonb AND leader.state->>'phase' IS DISTINCT FROM 'complete'
  AND coalesce((leader.state->>'stageIndex')::int,0)<5
  AND NOT(coalesce((leader.state->>'stageIndex')::int,0)=4 AND coalesce(leader.state->>'phase','')='resolved');
$$;

CREATE FUNCTION public.kq_warehouse_care_quote(p_user uuid,p_plan jsonb,p_kind text,p_zones jsonb,p_at timestamptz) RETURNS jsonb
LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE
 rules jsonb:=public.kq_warehouse_care_rules(); zone text; candidate record; reason text;
 reserved int8multirange:='{}'; unit int8multirange; accepted jsonb:='[]'; targets jsonb:='[]';
 total int:=0; litres int; doses int; total_travel int:=0; previous_zone text;
BEGIN
 IF p_kind IS NULL OR p_kind NOT IN ('water','nutrition')
  OR jsonb_typeof(p_zones) IS DISTINCT FROM 'array'
 THEN RAISE EXCEPTION 'kq_care_order_invalid'; END IF;
 IF jsonb_array_length(p_zones) NOT BETWEEN 1 AND 52
  OR EXISTS(SELECT 1 FROM jsonb_array_elements(p_zones) z WHERE jsonb_typeof(z)<>'string' OR length(btrim(z#>>'{}')) NOT BETWEEN 1 AND 80)
  OR (SELECT count(DISTINCT z) FROM jsonb_array_elements_text(p_zones) z)<>jsonb_array_length(p_zones)
 THEN RAISE EXCEPTION 'kq_care_order_invalid'; END IF;
 SELECT w.zone_id INTO previous_zone FROM public.kq_warehouse_cleaning_work w
  WHERE w.user_id=p_user AND w.care_status IN ('queued','active','completed','blocked')
   AND (w.ends_at IS NOT NULL OR w.care_status='queued')
  ORDER BY CASE w.care_status WHEN 'queued' THEN 0 WHEN 'active' THEN 1 ELSE 2 END,
   CASE WHEN w.care_status='queued' THEN w.position END DESC,w.ends_at DESC LIMIT 1;
 FOR zone IN SELECT value FROM jsonb_array_elements_text(p_zones) LOOP
  SELECT * INTO candidate FROM public.kq_warehouse_care_needs(p_user,p_at) n WHERE n.zone_id=zone;
  unit:='{}'; doses:=0; litres:=0; reason:=NULL;
  IF NOT FOUND THEN reason:='Culture inactive';
  ELSIF NOT public.kq_warehouse_zone_work_access(p_plan,zone) THEN reason:='Passage bloqué sur le plan enregistré';
  ELSIF EXISTS(SELECT 1 FROM public.kq_warehouse_cleaning_work w WHERE w.user_id=p_user AND w.run_id=candidate.run_id
   AND w.step=p_kind AND w.care_status IN ('queued','active')) THEN reason:='Soin déjà dans la file';
  ELSIF p_kind='water' THEN
   IF candidate.water>candidate.target-(rules->>'watchGap')::int THEN reason:='Hydratation proche de la consigne';
   ELSE litres:=candidate.area; END IF;
  ELSIF candidate.nutrition_available<=0 THEN reason:='Aucune dose compatible disponible pour ce cycle';
  ELSE
   IF NOT isempty(candidate.nutrition_units) THEN
    IF isempty(candidate.nutrition_units-reserved) THEN reason:='Stock insuffisant pour toutes les zones sélectionnées';
    ELSE unit:=public.kq_supply_first(candidate.nutrition_units-reserved,1); END IF;
   END IF;
   IF reason IS NULL THEN doses:=1; reserved:=reserved+unit; END IF;
  END IF;
  IF reason IS NULL THEN
   total:=total+1;
   total_travel:=total_travel+public.kq_warehouse_care_travel_seconds(p_plan,zone,previous_zone);
   previous_zone:=zone;
   accepted:=accepted||jsonb_build_object('zoneId',zone,'runId',candidate.run_id,'units',unit::text,
    'targetPercent',CASE WHEN p_kind='water' THEN candidate.target END);
  END IF;
  targets:=targets||jsonb_build_object('zoneId',zone,'accepted',reason IS NULL,'reason',reason,'waterLitres',litres,'inputDoses',doses);
 END LOOP;
 RETURN jsonb_build_object('kind',p_kind,'targets',targets,'accepted',accepted,
  'quoteKey',md5(jsonb_build_object('kind',p_kind,'targets',targets,'accepted',accepted,'plan',p_plan,'travel',total_travel)::text),
  'durationSeconds',total_travel+total*(rules->>'workSeconds')::int,
  'workHours',total*(rules->>'workHours')::numeric,'inputDoses',CASE p_kind WHEN 'nutrition' THEN total ELSE 0 END);
END $$;

CREATE FUNCTION public.kq_warehouse_care_refill(p_water numeric,p_target int,p_served int,p_area int) RETURNS numeric
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT least(p_target,p_water+ceil((p_target-p_water)*least(p_served,p_area)::numeric/p_area));
$$;

CREATE FUNCTION public.kq_warehouse_care_apply_water(p_run uuid,p_at timestamptz,p_water int,p_target int,p_served int,p_area int) RETURNS void
LANGUAGE sql SET search_path='' AS $$
 UPDATE public.kq_runs SET warehouse_water_at=p_at,
  warehouse_water_percent=public.kq_warehouse_care_refill(p_water,p_target,p_served,p_area)
 WHERE id=p_run AND p_area>0 AND p_served>0 AND p_water<p_target
  AND (warehouse_water_at IS NULL OR warehouse_water_at<=p_at);
$$;

-- Advance one program on its original cadence. It returns the new water
-- anchor without writing the run, so an UPDATE of the run's stage can fold
-- the same due events into NEW without a recursive row update.
CREATE FUNCTION public.kq_warehouse_station_water_advance(
 p_program public.kq_warehouse_irrigation_programs,p_at timestamptz,p_level numeric,p_anchor timestamptz,
 p_stage int,p_target int,p_supplied int,p_area int
) RETURNS TABLE(water numeric,water_at timestamptz,next_at timestamptz)
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE
 rules jsonb:=public.kq_warehouse_care_rules(); current_level numeric; latest_tick timestamptz; tick timestamptz;
 cadence interval:=make_interval(mins=>(rules->>'stationMinutes')::int);
BEGIN
 water:=p_level;
 water_at:=p_anchor;
 next_at:=p_program.next_care_at;
 IF p_program.next_care_at IS NULL OR p_program.next_care_at>p_at THEN RETURN NEXT; RETURN; END IF;
 latest_tick:=p_at-mod(extract(epoch FROM p_at-p_program.next_care_at),extract(epoch FROM cadence))*interval '1 second';
 IF p_supplied>0 AND p_area>0 THEN
  -- The 48-hour catch-up window exceeds the maximum fall to the absence floor.
  FOR tick IN SELECT generate_series(greatest(latest_tick-48*cadence,p_program.next_care_at),latest_tick,cadence) LOOP
   CONTINUE WHEN tick<water_at;
   current_level:=public.kq_warehouse_water_percent(water,water_at,p_stage,tick);
   IF round(current_level)<=p_target-(rules->>'careGap')::int THEN
    water:=public.kq_warehouse_care_refill(current_level,p_target,p_supplied,p_area);
    water_at:=tick;
   END IF;
  END LOOP;
 END IF;
 next_at:=latest_tick+cadence;
 UPDATE public.kq_warehouse_irrigation_programs SET next_care_at=next_at
  WHERE user_id=p_program.user_id AND station_id=p_program.station_id AND zone_id=p_program.zone_id AND program_kind='water';
 RETURN NEXT;
END $$;

-- Apply the preceding stage's due water events in time order before the
-- new rate enters force. Write the resulting level on NEW, without updating
-- the run recursively. The campaign projection invokes this for each zone.
CREATE FUNCTION public.kq_warehouse_water_before_stage() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 old_stage int:=coalesce((OLD.state->>'stageIndex')::int,0); at timestamptz:=clock_timestamp();
 program public.kq_warehouse_irrigation_programs%ROWTYPE; work public.kq_warehouse_cleaning_work%ROWTYPE;
 plan jsonb; supplied int; updated record; issue text; work_time timestamptz; current_level numeric;
 rules jsonb:=public.kq_warehouse_care_rules();
 target int:=coalesce(OLD.warehouse_water_target,(rules->>'target')::int);
 area int:=coalesce((OLD.state#>>'{warehouse,activeAreaM2}')::int,1);
 level_at timestamptz:=coalesce(OLD.warehouse_water_at,OLD.started_at);
 level numeric:=OLD.warehouse_water_percent;
BEGIN
 IF old_stage IS NOT DISTINCT FROM coalesce((NEW.state->>'stageIndex')::int,0)
  OR OLD.warehouse_zone_id IS NULL THEN RETURN NEW; END IF;
 SELECT * INTO program FROM public.kq_warehouse_irrigation_programs
  WHERE user_id=OLD.user_id AND care_run_id=OLD.id AND next_care_at<=at;
 SELECT * INTO work FROM public.kq_warehouse_cleaning_work
  WHERE user_id=OLD.user_id AND run_id=OLD.id AND step='water' AND care_status='active' AND ends_at<=at;
 IF program.user_id IS NOT NULL OR work.request_key IS NOT NULL THEN
  SELECT state INTO plan FROM public.kq_warehouse_layouts WHERE user_id=OLD.user_id;
 END IF;
 IF program.user_id IS NOT NULL THEN
  supplied:=CASE WHEN plan ? 'stationPlacements' THEN
   coalesce((public.kq_warehouse_preparation_station_coverage(plan)->program.zone_id->>program.station_id)::int,0) ELSE 0 END;
 END IF;
 IF work.request_key IS NOT NULL THEN
  IF program.next_care_at<=work.ends_at THEN
   SELECT * INTO STRICT updated FROM public.kq_warehouse_station_water_advance(program,work.ends_at,level,level_at,old_stage,target,supplied,area);
   level:=updated.water;
   level_at:=updated.water_at;
   program.next_care_at:=updated.next_at;
  END IF;
  work_time:=greatest(work.ends_at,level_at);
  current_level:=public.kq_warehouse_water_percent(level,level_at,old_stage,work_time);
  IF OLD.status<>'active' OR OLD.state->'cultureDead'='true'::jsonb OR OLD.state->>'phase'='complete'
   OR old_stage>=5 OR (old_stage=4 AND OLD.state->>'phase'='resolved') THEN
   issue:='Culture terminée ou remplacée';
  ELSIF NOT public.kq_warehouse_zone_work_access(plan,work.zone_id) THEN
   issue:='Passage bloqué. Vérifie le plan enregistré.';
  ELSIF round(current_level)>least(target,work.water_target)-(rules->>'watchGap')::int THEN
   issue:='Hydratation proche de la consigne';
  ELSE
   level:=work.water_target;
   level_at:=work_time;
  END IF;
  UPDATE public.kq_warehouse_cleaning_work SET care_status=CASE WHEN issue IS NULL THEN 'completed' ELSE 'blocked' END,reason=issue
   WHERE user_id=OLD.user_id AND request_key=work.request_key;
 END IF;
 IF program.next_care_at<=at THEN
  SELECT * INTO STRICT updated FROM public.kq_warehouse_station_water_advance(program,at,level,level_at,old_stage,target,supplied,area);
  level:=updated.water;
  level_at:=updated.water_at;
 END IF;
 NEW.warehouse_water_percent:=public.kq_warehouse_water_percent(level,level_at,old_stage,at);
 NEW.warehouse_water_at:=at;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_warehouse_water_before_stage BEFORE UPDATE OF state ON public.kq_runs
 FOR EACH ROW EXECUTE FUNCTION public.kq_warehouse_water_before_stage();

CREATE FUNCTION public.kq_warehouse_station_water_settle(p_user uuid,p_plan jsonb,p_at timestamptz) RETURNS void
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE
 program public.kq_warehouse_irrigation_programs%ROWTYPE;
 station_coverage jsonb; candidate record; updated record; supplied int;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.kq_warehouse_irrigation_programs
  WHERE user_id=p_user AND care_run_id IS NOT NULL AND next_care_at<=p_at) THEN RETURN; END IF;
 station_coverage:=CASE WHEN p_plan ? 'stationPlacements' THEN public.kq_warehouse_preparation_station_coverage(p_plan) ELSE '{}'::jsonb END;
 FOR program IN SELECT * FROM public.kq_warehouse_irrigation_programs
  WHERE user_id=p_user AND care_run_id IS NOT NULL AND next_care_at<=p_at
  ORDER BY station_id,zone_id LOOP
  SELECT n.*,r.warehouse_water_percent AS level,coalesce(r.warehouse_water_at,r.started_at) AS anchor,
   coalesce((r.state->>'stageIndex')::int,0) AS stage
  INTO candidate FROM public.kq_warehouse_care_needs(p_user,p_at) n JOIN public.kq_runs r ON r.id=n.run_id
  WHERE n.run_id=program.care_run_id;
  IF NOT FOUND THEN CONTINUE; END IF;
  supplied:=coalesce((station_coverage->program.zone_id->>program.station_id)::int,0);
  SELECT * INTO STRICT updated FROM public.kq_warehouse_station_water_advance(program,p_at,candidate.level,candidate.anchor,
   candidate.stage,candidate.target,supplied,candidate.area);
  IF updated.water_at IS DISTINCT FROM candidate.anchor OR updated.water IS DISTINCT FROM candidate.level THEN
   UPDATE public.kq_runs SET warehouse_water_percent=updated.water,warehouse_water_at=updated.water_at WHERE id=candidate.run_id;
  END IF;
 END LOOP;
END $$;

CREATE FUNCTION public.kq_warehouse_care_failure(p_user uuid,p_plan jsonb,p_work public.kq_warehouse_cleaning_work,p_at timestamptz) RETURNS text
LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE need record; stock record;
BEGIN
 SELECT * INTO need FROM public.kq_warehouse_care_needs(p_user,p_at) n WHERE n.run_id=p_work.run_id AND n.zone_id=p_work.zone_id;
 IF NOT FOUND THEN RETURN 'Culture terminée ou remplacée'; END IF;
 IF NOT public.kq_warehouse_zone_work_access(p_plan,p_work.zone_id) THEN RETURN 'Passage bloqué. Vérifie le plan enregistré.'; END IF;
 IF p_work.step='water' THEN
  IF need.water>least(need.target,p_work.water_target)-(public.kq_warehouse_care_rules()->>'watchGap')::int
   THEN RETURN 'Hydratation proche de la consigne'; END IF;
 ELSE
  SELECT * INTO stock FROM public.kq_supply_run_stock(p_user) s WHERE s.run_id=p_work.run_id AND s.code='WAREHOUSE-NUTRITION-BASE';
  IF NOT FOUND OR need.area<=stock.consumed OR (
    CASE WHEN isempty(p_work.input_units) THEN stock.reserved<=0
     ELSE NOT EXISTS(SELECT 1 FROM public.kq_warehouse_input_stock s
      WHERE s.user_id=p_user AND s.code='WAREHOUSE-NUTRITION-BASE' AND s.remaining_units @> p_work.input_units)
    END
   ) THEN RETURN 'Dose réservée devenue indisponible'; END IF;
 END IF;
 RETURN NULL;
END $$;

CREATE FUNCTION public.kq_warehouse_care_complete_input(p_user uuid,p_work public.kq_warehouse_cleaning_work) RETURNS void
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE leader uuid; applied jsonb;
BEGIN
 IF NOT isempty(p_work.input_units) THEN
  UPDATE public.kq_warehouse_run_inputs SET reserved=reserved+1,held_units=held_units+p_work.input_units
   WHERE run_id=p_work.run_id AND code='WAREHOUSE-NUTRITION-BASE';
  IF NOT FOUND THEN RAISE EXCEPTION 'kq_preparation_reserved'; END IF;
 END IF;
 PERFORM public.kq_warehouse_consume_inputs(p_user,p_work.run_id,'{"WAREHOUSE-NUTRITION-BASE":1}'::jsonb);
 SELECT s.leader_id INTO STRICT leader FROM public.kq_supply_runs(p_user) s WHERE s.run_id=p_work.run_id;
 SELECT coalesce(jsonb_object_agg(i.code,i.consumed),'{}'::jsonb) INTO applied FROM public.kq_warehouse_run_inputs i
  WHERE i.run_id=p_work.run_id AND i.consumed>0 AND i.code NOT LIKE 'CARE-%';
 UPDATE public.kq_runs SET state=jsonb_set(state,ARRAY['warehousePreparations',p_work.zone_id,'used'],applied),
  updated_at=greatest(clock_timestamp(),updated_at+interval '1 microsecond')
 WHERE id=leader AND user_id=p_user AND status='active';
 IF NOT FOUND THEN RAISE EXCEPTION 'kq_preparation_run'; END IF;
END $$;

-- Reuse the work-day ledger at the intervention's actual start, including
-- the daily cap, planned hours and actor check used by other game screens.
DO $migration$
DECLARE
  body text:=pg_get_functiondef('public.kq_player_work_charge(uuid,numeric)'::regprocedure);
  anchor text:='current_day:=public.kq_player_work_day(p_user);';
BEGIN
  IF position(anchor IN body)=0 THEN RAISE EXCEPTION 'warehouse_care_workday_changed'; END IF;
  body:=replace(body,'public.kq_player_work_charge(p_user uuid, p_hours numeric)',
   'public.kq_player_work_charge_at(p_user uuid, p_hours numeric, p_at timestamptz)');
  body:=replace(body,anchor,'current_day:=public.kq_player_work_day(p_user,p_at);');
  body:=replace(body,$anchor$public.kq_warehouse_actor_cleaning_until(p_user,'player',now())$anchor$,
   $change$public.kq_warehouse_actor_cleaning_until(p_user,'player',p_at)$change$);
  EXECUTE body;
END $migration$;
CREATE OR REPLACE FUNCTION public.kq_player_work_charge(p_user uuid,p_hours numeric) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 SELECT public.kq_player_work_charge_at(p_user,p_hours,now());
$$;

-- A resumed session resolves the same timeline: due station ticks precede a
-- manual result at that time, and the next visit starts after the preceding
-- one finishes when the existing actor schedule and ledger permit it.
CREATE FUNCTION public.kq_warehouse_care_settle(p_user uuid,p_plan jsonb,p_at timestamptz,p_dispatch boolean) RETURNS void
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE
 work public.kq_warehouse_cleaning_work%ROWTYPE; need record;
 rules jsonb:=public.kq_warehouse_care_rules(); issue text; staff jsonb;
 starts timestamptz; works timestamptz; finish timestamptz; settled_at timestamptz; available_at timestamptz;
 origin timestamptz; busy_until timestamptz; queue_reason text; previous_zone text;
 work_interval interval:=make_interval(secs=>(rules->>'workSeconds')::int);
BEGIN
 SELECT coalesce(c.business_started_at,w.created_at) INTO origin
 FROM public.kq_equipment_wallets w LEFT JOIN public.kq_commerce_accounts c USING(user_id) WHERE w.user_id=p_user;
 LOOP
  SELECT * INTO work FROM public.kq_warehouse_cleaning_work WHERE user_id=p_user AND care_status='active';
  IF FOUND THEN
   EXIT WHEN work.ends_at>p_at;
   PERFORM public.kq_warehouse_station_water_settle(p_user,p_plan,work.ends_at);
   SELECT greatest(work.ends_at,r.warehouse_water_at) INTO settled_at FROM public.kq_runs r WHERE r.id=work.run_id;
   issue:=public.kq_warehouse_care_failure(p_user,p_plan,work,settled_at);
   IF issue IS NULL THEN
    BEGIN
     UPDATE public.kq_warehouse_cleaning_work SET care_status='completed' WHERE user_id=p_user AND request_key=work.request_key;
     IF work.step='water' THEN
      SELECT * INTO STRICT need FROM public.kq_warehouse_care_needs(p_user,settled_at) n WHERE n.run_id=work.run_id;
      PERFORM public.kq_warehouse_care_apply_water(need.run_id,settled_at,need.water,work.water_target,need.area,need.area);
     ELSE
      PERFORM public.kq_warehouse_care_complete_input(p_user,work);
     END IF;
    EXCEPTION WHEN raise_exception THEN
     IF SQLERRM NOT IN ('kq_preparation_stock','kq_preparation_run','kq_preparation_reserved','kq_preparation_coverage') THEN RAISE; END IF;
     issue:='Le stock ou la culture a changé pendant le soin';
    END;
   END IF;
   IF issue IS NOT NULL THEN
    UPDATE public.kq_warehouse_cleaning_work SET care_status='blocked',reason=issue WHERE user_id=p_user AND request_key=work.request_key;
   END IF;
   available_at:=work.ends_at;
   previous_zone:=work.zone_id;
  END IF;

  SELECT * INTO work FROM public.kq_warehouse_cleaning_work WHERE user_id=p_user AND care_status='queued' ORDER BY position LIMIT 1;
  EXIT WHEN NOT FOUND;
  IF available_at IS NULL THEN
   SELECT w.ends_at,w.zone_id INTO available_at,previous_zone FROM public.kq_warehouse_cleaning_work w
    WHERE w.user_id=p_user AND w.care_status IN ('completed','blocked') AND w.ends_at IS NOT NULL
    ORDER BY w.ends_at DESC LIMIT 1;
  END IF;
  -- The existing work ledger retains two weeks. Very old assignments resume
  -- within the current available accounting window.
  starts:=greatest(work.queued_at,available_at,p_at-interval '24 hours');
  queue_reason:=NULL;
  LOOP
   EXIT WHEN starts>p_at OR (starts=p_at AND NOT p_dispatch);
   PERFORM public.kq_warehouse_station_water_settle(p_user,p_plan,starts);
   issue:=public.kq_warehouse_care_failure(p_user,p_plan,work,starts);
   IF issue IS NOT NULL THEN
    UPDATE public.kq_warehouse_cleaning_work SET care_status='blocked',reason=issue WHERE user_id=p_user AND request_key=work.request_key;
    EXIT;
   END IF;
   works:=starts+make_interval(secs=>public.kq_warehouse_care_travel_seconds(p_plan,work.zone_id,previous_zone));
   finish:=works+work_interval;
   SELECT state INTO staff FROM public.kq_staff_accounts WHERE user_id=p_user;
   SELECT greatest(
    (SELECT max((t->>'completesAt')::timestamptz) FROM jsonb_array_elements(staff->'tasks') t
     WHERE t->>'employeeId'='player' AND t->>'status' IN ('running','completed')
      AND (t->>'startedAt')::timestamptz<finish AND (t->>'completesAt')::timestamptz>starts),
    (SELECT max((s->>'readyAt')::timestamptz) FROM public.kq_processing_jobs j
     CROSS JOIN LATERAL jsonb_array_elements(j.segments) s
     WHERE j.user_id=p_user AND coalesce(s#>>'{actor,id}','player')='player'
      AND (s->>'startedAt')::timestamptz<finish AND (s->>'readyAt')::timestamptz>starts),
    (SELECT max(w.ends_at) FROM public.kq_warehouse_cleaning_work w WHERE w.user_id=p_user AND w.actor='player'
     AND w.care_status IS NULL AND w.starts_at<finish AND w.ends_at>starts))
   INTO busy_until;
   IF busy_until IS NOT NULL THEN
    starts:=busy_until;
    queue_reason:='Personnage occupé';
    CONTINUE;
   END IF;
   BEGIN
    PERFORM public.kq_player_work_charge_at(p_user,(rules->>'workHours')::numeric,starts);
   EXCEPTION WHEN raise_exception THEN
    IF SQLERRM<>'player_work_exhausted' THEN RAISE; END IF;
    starts:=origin+public.kq_player_work_day(p_user,starts)*interval '4 hours';
    queue_reason:='Reprendra au prochain jour de travail';
    CONTINUE;
   END;
   UPDATE public.kq_warehouse_cleaning_work SET starts_at=starts,works_at=works,ends_at=finish,care_status='active',reason=NULL,
    water_target=CASE WHEN work.step='water' THEN
     (SELECT n.target FROM public.kq_warehouse_care_needs(p_user,starts) n WHERE n.run_id=work.run_id) END
   WHERE user_id=p_user AND request_key=work.request_key;
   EXIT;
  END LOOP;
  IF starts>p_at OR (starts=p_at AND NOT p_dispatch) THEN
   UPDATE public.kq_warehouse_cleaning_work SET reason=queue_reason WHERE user_id=p_user AND request_key=work.request_key
    AND reason IS DISTINCT FROM queue_reason;
   EXIT;
  END IF;
 END LOOP;

 PERFORM public.kq_warehouse_station_water_settle(p_user,p_plan,p_at);
 FOR work IN SELECT * FROM public.kq_warehouse_cleaning_work
  WHERE user_id=p_user AND care_status='queued' ORDER BY position LOOP
  issue:=public.kq_warehouse_care_failure(p_user,p_plan,work,p_at);
  IF issue IS NOT NULL THEN
   UPDATE public.kq_warehouse_cleaning_work SET care_status='blocked',reason=issue WHERE user_id=p_user AND request_key=work.request_key;
  END IF;
 END LOOP;
END $$;

CREATE FUNCTION public.kq_warehouse_care_snapshot(p_user uuid,p_plan jsonb,p_at timestamptz) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 WITH station_coverage AS (
  SELECT CASE WHEN p_plan ? 'stationPlacements' AND EXISTS(
   SELECT 1 FROM public.kq_warehouse_irrigation_programs WHERE user_id=p_user AND care_run_id IS NOT NULL)
   THEN public.kq_warehouse_preparation_station_coverage(p_plan) ELSE '{}'::jsonb END AS zones
 ), needs AS MATERIALIZED (
  SELECT * FROM public.kq_warehouse_care_needs(p_user,p_at)
 ), programs AS (
  SELECT p.station_id,p.zone_id,p.care_run_id,(coalesce((c.zones->p.zone_id->>p.station_id)::int,0)>0) AS valid
   FROM public.kq_warehouse_irrigation_programs p JOIN needs n ON n.run_id=p.care_run_id CROSS JOIN station_coverage c
   WHERE p.user_id=p_user
 ), work AS (
  SELECT w.*,CASE WHEN w.care_status='active' THEN CASE WHEN p_at<w.works_at THEN 'travel' ELSE 'working' END ELSE w.care_status END AS phase
   FROM public.kq_warehouse_cleaning_work w WHERE w.user_id=p_user AND w.care_status IS NOT NULL
 ), recent AS (
  SELECT * FROM work ORDER BY
   CASE care_status WHEN 'active' THEN 0 WHEN 'queued' THEN 1 ELSE 2 END,
   CASE WHEN care_status='queued' THEN position END ASC,position DESC LIMIT 100
 )
 SELECT jsonb_build_object('serverNow',p_at,
  'needs',coalesce((SELECT jsonb_agg(jsonb_build_object(
   'zoneId',n.zone_id,'runId',n.run_id,'waterPercent',n.water,'targetPercent',n.target,
   'status',CASE WHEN n.water<=n.target-(rules->>'careGap')::int THEN 'care'
    WHEN n.water<=n.target-(rules->>'watchGap')::int THEN 'watch' ELSE 'good' END,
   'pending',coalesce((SELECT w.phase FROM work w WHERE w.run_id=n.run_id AND w.step='water' AND w.care_status IN ('queued','active')),
    (SELECT 'scheduled' FROM programs p WHERE p.care_run_id=n.run_id AND p.valid)),
   'nutritionAvailable',CASE WHEN EXISTS(SELECT 1 FROM work w WHERE w.run_id=n.run_id AND w.step='nutrition'
    AND w.care_status IN ('queued','active')) THEN 0 ELSE n.nutrition_available END)
   ORDER BY n.zone_id) FROM needs n CROSS JOIN public.kq_warehouse_care_rules() rules),'[]'::jsonb),
  'missions',coalesce((SELECT jsonb_agg(jsonb_build_object(
   'id',w.request_key,'orderId',w.order_id,'zoneId',w.zone_id,'runId',w.run_id,'kind',w.step,'status',w.phase,
   'reason',w.reason,'startsAt',w.starts_at,'worksAt',w.works_at,'endsAt',w.ends_at) ORDER BY
   CASE w.care_status WHEN 'active' THEN 0 WHEN 'queued' THEN 1 ELSE 2 END,
   CASE WHEN w.care_status='queued' THEN w.position END ASC,w.position DESC)
   FROM recent w),'[]'::jsonb),
  'programs',coalesce((SELECT jsonb_agg(jsonb_build_object(
   'stationId',p.station_id,'zoneId',p.zone_id,'status',CASE WHEN p.valid THEN 'scheduled' ELSE 'blocked' END,
   'reason',CASE WHEN NOT p.valid THEN 'Raccordement indisponible sur le plan enregistré' END)
   ORDER BY p.zone_id,p.station_id) FROM programs p),'[]'::jsonb));
$$;

CREATE FUNCTION public.rpc_kq_warehouse_care_orders(p_user_id uuid,p_command jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 plan jsonb; at timestamptz; action text:=p_command->>'action'; request uuid; previous jsonb; quote jsonb;
 entry jsonb; target int; max_position bigint; move_position bigint; mission public.kq_warehouse_cleaning_work%ROWTYPE;
 zone text:=p_command->>'zoneId'; station text:=p_command->>'stationId'; run uuid; placement jsonb;
 rules jsonb:=public.kq_warehouse_care_rules();
BEGIN
 IF p_user_id IS NULL OR (p_command IS NOT NULL AND jsonb_typeof(p_command) IS DISTINCT FROM 'object')
  THEN RAISE EXCEPTION 'kq_care_order_invalid'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 at:=clock_timestamp();
 SELECT state INTO plan FROM public.kq_warehouse_layouts WHERE user_id=p_user_id;
 IF p_command IS NULL THEN
  PERFORM public.kq_warehouse_care_settle(p_user_id,plan,at,true);
  RETURN public.kq_warehouse_care_snapshot(p_user_id,plan,at);
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.kq_equipment_wallets WHERE user_id=p_user_id) THEN RAISE EXCEPTION 'kq_care_order_profile'; END IF;
 PERFORM public.kq_warehouse_care_settle(p_user_id,plan,at,false);
 IF action='quote' THEN
  quote:=public.kq_warehouse_care_quote(p_user_id,plan,p_command->>'kind',p_command->'zoneIds',at);
  RETURN public.kq_warehouse_care_snapshot(p_user_id,plan,at)||jsonb_build_object('quote',quote-'accepted');
 END IF;
 IF NOT coalesce(p_command->>'requestKey' ~* '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$',false)
  THEN RAISE EXCEPTION 'kq_care_order_invalid'; END IF;
 request:=(p_command->>'requestKey')::uuid;
 SELECT command INTO previous FROM public.kq_warehouse_preparation_receipts WHERE user_id=p_user_id AND request_key=request;
 IF FOUND THEN
  IF previous IS DISTINCT FROM p_command THEN RAISE EXCEPTION 'kq_care_order_conflict'; END IF;
  PERFORM public.kq_warehouse_care_settle(p_user_id,plan,at,true);
  RETURN public.kq_warehouse_care_snapshot(p_user_id,plan,at);
 END IF;
 CASE action
 WHEN 'enqueue' THEN
  quote:=public.kq_warehouse_care_quote(p_user_id,plan,p_command->>'kind',p_command->'zoneIds',at);
  IF p_command->>'expectedQuoteKey' IS DISTINCT FROM quote->>'quoteKey' THEN RAISE EXCEPTION 'kq_care_order_quote_changed'; END IF;
  IF quote->'accepted'='[]'::jsonb THEN RAISE EXCEPTION 'kq_care_order_no_targets'; END IF;
  IF (SELECT count(*) FROM public.kq_warehouse_cleaning_work WHERE user_id=p_user_id AND care_status IN ('queued','active'))
     +jsonb_array_length(quote->'accepted')>100 THEN RAISE EXCEPTION 'kq_care_order_queue_full'; END IF;
  SELECT coalesce(max(position),0) INTO max_position FROM public.kq_warehouse_cleaning_work WHERE user_id=p_user_id;
  FOR entry IN SELECT value FROM jsonb_array_elements(quote->'accepted') LOOP
   max_position:=max_position+1;
   INSERT INTO public.kq_warehouse_cleaning_work (user_id,request_key,step,actor,run_id,zone_id,order_id,position,queued_at,care_status,input_units)
   VALUES(p_user_id,gen_random_uuid(),p_command->>'kind','player',(entry->>'runId')::uuid,entry->>'zoneId',request,max_position,at,'queued',
    (entry->>'units')::int8multirange);
  END LOOP;
 WHEN 'cancel','reorder' THEN
  IF NOT coalesce(p_command->>'missionId' ~* '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$',false)
   THEN RAISE EXCEPTION 'kq_care_order_invalid'; END IF;
  SELECT * INTO mission FROM public.kq_warehouse_cleaning_work WHERE user_id=p_user_id
   AND request_key=(p_command->>'missionId')::uuid AND care_status='queued';
  IF NOT FOUND THEN RAISE EXCEPTION 'kq_care_order_mission_started'; END IF;
  IF action='cancel' THEN
   UPDATE public.kq_warehouse_cleaning_work SET care_status='cancelled',reason=NULL
    WHERE user_id=p_user_id AND request_key=mission.request_key;
  ELSE
   IF p_command->>'direction'='up' THEN
    SELECT max(position) INTO move_position FROM public.kq_warehouse_cleaning_work
     WHERE user_id=p_user_id AND care_status='queued' AND position<mission.position;
   ELSIF p_command->>'direction'='down' THEN
    SELECT min(position) INTO move_position FROM public.kq_warehouse_cleaning_work
     WHERE user_id=p_user_id AND care_status='queued' AND position>mission.position;
   ELSE RAISE EXCEPTION 'kq_care_order_invalid'; END IF;
   IF move_position IS NOT NULL THEN
    UPDATE public.kq_warehouse_cleaning_work SET position=CASE position WHEN move_position THEN mission.position ELSE move_position END
    WHERE user_id=p_user_id AND care_status='queued' AND position IN (move_position,mission.position);
   END IF;
  END IF;
 WHEN 'setpoint' THEN
  IF jsonb_typeof(p_command->'targetPercent') IS DISTINCT FROM 'number'
   OR (p_command->>'targetPercent')::numeric NOT BETWEEN 55 AND 90
   OR mod((p_command->>'targetPercent')::numeric,1)<>0 THEN RAISE EXCEPTION 'kq_care_order_invalid'; END IF;
  target:=(p_command->>'targetPercent')::numeric::int;
  SELECT n.run_id INTO run FROM public.kq_warehouse_care_needs(p_user_id,at) n WHERE n.zone_id=zone;
  IF NOT FOUND THEN RAISE EXCEPTION 'kq_care_order_zone'; END IF;
  UPDATE public.kq_runs SET warehouse_water_target=target WHERE id=run;
 WHEN 'station' THEN
  IF NOT coalesce(length(btrim(station)) BETWEEN 1 AND 80 AND length(btrim(zone)) BETWEEN 1 AND 80,false)
   OR jsonb_typeof(p_command->'enabled') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'kq_care_order_invalid'; END IF;
  IF (p_command->>'enabled')::boolean THEN
   SELECT n.run_id INTO run FROM public.kq_warehouse_care_needs(p_user_id,at) n WHERE n.zone_id=zone;
   IF NOT FOUND THEN RAISE EXCEPTION 'kq_care_order_zone'; END IF;
   SELECT s INTO placement FROM jsonb_array_elements(plan->'stationPlacements') s WHERE s->>'id'=station AND s->>'code'='SIM-WATER-03';
   IF NOT FOUND OR coalesce((public.kq_warehouse_preparation_station_coverage(plan)->zone->>station)::int,0)<=0
    THEN RAISE EXCEPTION 'kq_care_order_station'; END IF;
   DELETE FROM public.kq_warehouse_irrigation_programs WHERE user_id=p_user_id AND zone_id=zone
    AND care_run_id IS NOT NULL AND (station_id<>station OR care_run_id<>run);
   INSERT INTO public.kq_warehouse_irrigation_programs(user_id,station_id,zone_id,placement,quantities,starts_at,expires_at,program_kind,care_run_id,next_care_at)
    VALUES(p_user_id,station,zone,placement,'{}',at,'infinity'::timestamptz,'water',run,
     at+make_interval(secs=>(rules->>'firstStationSeconds')::int))
    ON CONFLICT(user_id,station_id,zone_id,program_kind) DO UPDATE SET care_run_id=excluded.care_run_id,placement=excluded.placement,
     quantities=excluded.quantities,starts_at=excluded.starts_at,expires_at=excluded.expires_at,next_care_at=excluded.next_care_at
    WHERE public.kq_warehouse_irrigation_programs.care_run_id IS DISTINCT FROM excluded.care_run_id;
  ELSE
   DELETE FROM public.kq_warehouse_irrigation_programs WHERE user_id=p_user_id AND zone_id=zone AND station_id=station AND care_run_id IS NOT NULL;
  END IF;
 ELSE RAISE EXCEPTION 'kq_care_order_invalid';
 END CASE;
 INSERT INTO public.kq_warehouse_preparation_receipts(user_id,request_key,command) VALUES(p_user_id,request,p_command);
 PERFORM public.kq_warehouse_care_settle(p_user_id,plan,at,true);
 RETURN public.kq_warehouse_care_snapshot(p_user_id,plan,at);
END $$;

SELECT pg_temp.kq_care_patch('public.kq_team_work_receipts(uuid)',
 $anchor$CASE step WHEN 'vacuum' THEN 'Passer l’aspirateur' ELSE 'Passer la serpillière' END,$anchor$,
 $change$CASE step WHEN 'vacuum' THEN 'Passer l’aspirateur' WHEN 'mop' THEN 'Passer la serpillière'
     WHEN 'water' THEN 'Arroser '||zone_id ELSE 'Nourrir '||zone_id END,$change$);
SELECT pg_temp.kq_care_patch('public.kq_team_work_receipts(uuid)',
 $anchor$extract(epoch FROM ends_at-starts_at)/600$anchor$,
 $change$CASE WHEN care_status IS NULL THEN extract(epoch FROM ends_at-starts_at)/600
     ELSE (public.kq_warehouse_care_rules()->>'workHours')::numeric END$change$);

REVOKE ALL ON FUNCTION public.kq_player_work_charge_at(uuid,numeric,timestamptz),public.kq_warehouse_care_rules(),
 public.kq_warehouse_zone_work_access(jsonb,text),public.kq_warehouse_zone_walk_distance(jsonb,text),
 public.kq_warehouse_care_travel_seconds(jsonb,text,text),
 public.kq_warehouse_water_percent(numeric,timestamptz,int,timestamptz),public.kq_warehouse_care_needs(uuid,timestamptz),
 public.kq_warehouse_care_quote(uuid,jsonb,text,jsonb,timestamptz),public.kq_warehouse_water_before_stage(),
 public.kq_warehouse_care_apply_water(uuid,timestamptz,int,int,int,int),
 public.kq_warehouse_care_refill(numeric,int,int,int),
 public.kq_warehouse_station_water_advance(public.kq_warehouse_irrigation_programs,timestamptz,numeric,timestamptz,int,int,int,int),
 public.kq_warehouse_station_water_settle(uuid,jsonb,timestamptz),
 public.kq_warehouse_care_failure(uuid,jsonb,public.kq_warehouse_cleaning_work,timestamptz),
 public.kq_warehouse_care_complete_input(uuid,public.kq_warehouse_cleaning_work),
 public.kq_warehouse_care_settle(uuid,jsonb,timestamptz,boolean),public.kq_warehouse_care_snapshot(uuid,jsonb,timestamptz),
 public.rpc_kq_warehouse_care_orders(uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_warehouse_care_orders(uuid,jsonb) TO service_role;

COMMIT;
