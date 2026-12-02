BEGIN;

CREATE TABLE public.kq_warehouse_irrigation_lines (
 user_id uuid PRIMARY KEY REFERENCES public.kq_equipment_wallets(user_id) ON DELETE CASCADE,
 owned integer NOT NULL CHECK(owned>=0),
 legacy_units integer NOT NULL CHECK(legacy_units BETWEEN 0 AND owned)
);
CREATE TABLE public.kq_warehouse_irrigation_links (
 user_id uuid NOT NULL REFERENCES public.kq_equipment_wallets(user_id) ON DELETE CASCADE,
 zone_id text NOT NULL,
 station_id text NOT NULL,
 line_units integer NOT NULL CHECK(line_units>0),
 geometry jsonb NOT NULL,
 connected boolean NOT NULL DEFAULT false,
 program_kind text CHECK(program_kind IN ('water','nutrition')),
 next_at timestamptz,
 block_reason text,
 PRIMARY KEY(user_id,zone_id)
);
CREATE TABLE public.kq_warehouse_irrigation_tanks (
 user_id uuid NOT NULL REFERENCES public.kq_equipment_wallets(user_id) ON DELETE CASCADE,
 station_id text NOT NULL,
 kind text NOT NULL CHECK(kind IN ('water','nutrition')),
 product_code text,
 litres integer NOT NULL CHECK(litres BETWEEN 0 AND 60),
 target_zones text[] NOT NULL,
 input_doses integer GENERATED ALWAYS AS (CASE WHEN kind='nutrition' THEN cardinality(target_zones) ELSE 0 END) STORED,
 CHECK((kind='water' AND product_code IS NULL) OR
       (kind='nutrition' AND product_code IN ('WAREHOUSE-NUTRITION-BASE','WAREHOUSE-NUTRITION-SUPPLEMENT'))),
 PRIMARY KEY(user_id,station_id)
);
CREATE TABLE public.kq_warehouse_irrigation_cycles (
 user_id uuid NOT NULL REFERENCES public.kq_equipment_wallets(user_id) ON DELETE CASCADE,
 id uuid NOT NULL DEFAULT gen_random_uuid(),
 station_id text NOT NULL,
 zone_id text NOT NULL,
 run_id uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN ('water','nutrition')),
 automatic boolean NOT NULL DEFAULT false,
 starts_at timestamptz NOT NULL,
 ends_at timestamptz NOT NULL CHECK(ends_at>starts_at),
 finished boolean NOT NULL DEFAULT false,
 reason text,
 PRIMARY KEY(user_id,id)
);
CREATE UNIQUE INDEX kq_warehouse_irrigation_pending_zone ON public.kq_warehouse_irrigation_cycles(user_id,zone_id) WHERE NOT finished;
CREATE INDEX kq_warehouse_irrigation_cycle_due ON public.kq_warehouse_irrigation_cycles(user_id,ends_at) WHERE NOT finished;
CREATE INDEX kq_warehouse_irrigation_program_due ON public.kq_warehouse_irrigation_links(user_id,next_at) WHERE next_at IS NOT NULL;
CREATE TABLE public.kq_warehouse_irrigation_history (
 user_id uuid NOT NULL REFERENCES public.kq_equipment_wallets(user_id) ON DELETE CASCADE,
 id uuid NOT NULL DEFAULT gen_random_uuid(),
 occurred_at timestamptz NOT NULL,
 station_id text,
 zone_id text,
 kind text NOT NULL CHECK(kind IN ('prepared','distributed','discarded','blocked','migrated')),
 litres integer NOT NULL DEFAULT 0 CHECK(litres>=0),
 input_doses integer NOT NULL DEFAULT 0 CHECK(input_doses>=0),
 reason text,
 PRIMARY KEY(user_id,id)
);
CREATE INDEX kq_warehouse_irrigation_history_recent ON public.kq_warehouse_irrigation_history(user_id,occurred_at DESC,id);
ALTER TABLE public.kq_warehouse_irrigation_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kq_warehouse_irrigation_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kq_warehouse_irrigation_tanks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kq_warehouse_irrigation_cycles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kq_warehouse_irrigation_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_warehouse_irrigation_lines,public.kq_warehouse_irrigation_links,
 public.kq_warehouse_irrigation_tanks,public.kq_warehouse_irrigation_cycles,public.kq_warehouse_irrigation_history
 FROM PUBLIC,anon,authenticated,service_role;

ALTER TABLE public.kq_runs ADD COLUMN warehouse_nutrition_at timestamptz,
 ADD COLUMN warehouse_nutrition_product text CHECK(warehouse_nutrition_product IN ('WAREHOUSE-NUTRITION-BASE','WAREHOUSE-NUTRITION-SUPPLEMENT'));
ALTER TABLE public.kq_warehouse_cleaning_work ADD COLUMN nutrition_product text NOT NULL DEFAULT 'WAREHOUSE-NUTRITION-BASE'
 CHECK(nutrition_product IN ('WAREHOUSE-NUTRITION-BASE','WAREHOUSE-NUTRITION-SUPPLEMENT'));

-- Convert only the paid coverage present in the layout. Assignments from
-- the previous projection are released as units, never as connected lines.
WITH legacy AS (
 SELECT w.user_id,greatest(
  coalesce((SELECT max((i->>'quantity')::int) FROM jsonb_array_elements(w.state->'optionInventory') i WHERE i->>'code'='SIM-WATER-02'),0),
  coalesce((SELECT sum((z->>'width')::int*(z->>'height')::int) FROM jsonb_array_elements(w.state->'zones') z
   WHERE z->'optionCodes' ? 'SIM-WATER-02'),0))::int AS units
 FROM public.kq_warehouse_layouts w
), converted AS (
 INSERT INTO public.kq_warehouse_irrigation_lines(user_id,owned,legacy_units)
 SELECT l.user_id,l.units,l.units FROM legacy l JOIN public.kq_equipment_wallets w USING(user_id) WHERE l.units>0
 ON CONFLICT(user_id) DO NOTHING RETURNING *
)
INSERT INTO public.kq_warehouse_irrigation_history(user_id,occurred_at,kind,reason)
 SELECT user_id,now(),'migrated',legacy_units||' unités Micro-Drip acquises transférées' FROM converted;

-- Old station preparations held physical unit ranges in their raw stock.
-- Deleting their holds restores availability without writing stock quantities.
WITH released AS (
 DELETE FROM public.kq_warehouse_irrigation_programs RETURNING *
)
INSERT INTO public.kq_warehouse_irrigation_history(user_id,occurred_at,station_id,zone_id,kind,input_doses,reason)
 SELECT user_id,now(),station_id,zone_id,'migrated',
  coalesce((SELECT sum(value::int) FROM jsonb_each_text(quantities)),0)::int,
  CASE program_kind WHEN 'water' THEN 'Ancien programme arrêté. Pose et raccordement requis.'
   ELSE 'Réservation historique libérée dans le stock brut.' END
 FROM released;

-- A pending manual visit keeps exactly the physical dose assigned to it.
-- The old run allocation can then be released even if that visit is cancelled.
UPDATE public.kq_warehouse_cleaning_work w SET input_units=public.kq_supply_first(i.held_units,1)
 FROM public.kq_warehouse_run_inputs i
 WHERE w.run_id=i.run_id AND i.code=w.nutrition_product AND i.reserved>0 AND NOT isempty(i.held_units)
 AND w.step='nutrition' AND w.care_status IN ('queued','active') AND isempty(w.input_units);
WITH released AS (
 UPDATE public.kq_warehouse_run_inputs i SET reserved=0,held_units='{}'
 FROM public.kq_runs r WHERE r.id=i.run_id AND i.reserved>0
  AND i.code IN ('WAREHOUSE-NUTRITION-BASE','WAREHOUSE-NUTRITION-SUPPLEMENT')
 RETURNING r.user_id,r.warehouse_zone_id
)
INSERT INTO public.kq_warehouse_irrigation_history(user_id,occurred_at,zone_id,kind,reason)
 SELECT user_id,now(),warehouse_zone_id,'migrated','Stock de culture réconcilié avec la file des soins.' FROM released;

CREATE FUNCTION public.kq_irrigation_station(p_plan jsonb,p_station text) RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT value FROM jsonb_array_elements(p_plan->'stationPlacements')
 WHERE value->>'id'=p_station AND value->>'code'='SIM-WATER-03';
$$;
CREATE FUNCTION public.kq_irrigation_zone(p_plan jsonb,p_zone text) RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT value FROM jsonb_array_elements(p_plan->'zones') WHERE value->>'id'=p_zone AND value->'active'='true'::jsonb;
$$;
CREATE FUNCTION public.kq_irrigation_route(p_plan jsonb,p_zone text,p_station text) RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 WITH endpoints AS (
  SELECT (s->>'x')::numeric+.94 sx,(s->>'y')::numeric+.147 sy,
   (z->>'x')::numeric+(z->>'width')::numeric/2 zx,
   (z->>'y')::numeric+(z->>'height')::numeric/2 zy
  FROM public.kq_irrigation_station(p_plan,p_station) s,public.kq_irrigation_zone(p_plan,p_zone) z
 ), walls AS (
  SELECT w->>'axis' axis,(w->>'x')::numeric wx,(w->>'y')::numeric wy,(w->>'length')::numeric len
  FROM jsonb_array_elements(p_plan->'partitions') w
 )
 SELECT jsonb_build_array(jsonb_build_object('x',sx,'y',sy),jsonb_build_object('x',mx,'y',my),
  jsonb_build_object('x',zx,'y',zy))
 FROM endpoints CROSS JOIN LATERAL (VALUES (1,zx,sy),(2,sx,zy)) path(rank,mx,my)
 WHERE sx IS NOT NULL AND zx IS NOT NULL AND NOT EXISTS (
  SELECT FROM walls CROSS JOIN LATERAL (VALUES (sx,sy,mx,my),(mx,my,zx,zy)) s(ax,ay,bx,by)
  WHERE CASE WHEN axis='x' AND ay=by THEN ay=wy+.5 AND least(ax,bx)<=wx+len AND greatest(ax,bx)>=wx
   WHEN axis='x' THEN ax BETWEEN wx AND wx+len AND wy+.5 BETWEEN least(ay,by) AND greatest(ay,by)
   WHEN ax=bx THEN ax=wx+.5 AND least(ay,by)<=wy+len AND greatest(ay,by)>=wy
   ELSE ay BETWEEN wy AND wy+len AND wx+.5 BETWEEN least(ax,bx) AND greatest(ax,bx) END
 )
 ORDER BY rank LIMIT 1;
$$;
CREATE FUNCTION public.kq_irrigation_geometry(p_plan jsonb,p_zone text,p_station text) RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE WHEN route IS NOT NULL THEN jsonb_build_object('width',zone->'width','height',zone->'height','route',route) END
 FROM public.kq_irrigation_route(p_plan,p_zone,p_station) route,public.kq_irrigation_zone(p_plan,p_zone) zone;
$$;
CREATE FUNCTION public.kq_irrigation_line_units(p_zone jsonb) RETURNS int
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT (p_zone->>'width')::int*(p_zone->>'height')::int;
$$;
CREATE FUNCTION public.kq_irrigation_available_lines(p_user uuid) RETURNS int
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT coalesce((SELECT owned FROM public.kq_warehouse_irrigation_lines WHERE user_id=p_user),0)
  -coalesce((SELECT sum(line_units)::int FROM public.kq_warehouse_irrigation_links WHERE user_id=p_user),0);
$$;

CREATE FUNCTION public.kq_irrigation_link_reason(p_plan jsonb,p_link public.kq_warehouse_irrigation_links) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE
  WHEN p_link.zone_id IS NULL THEN 'Pose des lignes requise.'
  WHEN public.kq_irrigation_station(p_plan,p_link.station_id) IS NULL THEN 'Centrale retirée du plan.'
  WHEN public.kq_irrigation_zone(p_plan,p_link.zone_id) IS NULL THEN 'Zone inactive ou retirée.'
  WHEN public.kq_irrigation_route(p_plan,p_link.zone_id,p_link.station_id) IS NULL THEN 'Une cloison bloque le tracé des lignes.'
  WHEN p_link.line_units<public.kq_irrigation_line_units(public.kq_irrigation_zone(p_plan,p_link.zone_id))
   THEN 'Couverture incomplète. Complète les lignes.'
  WHEN NOT p_link.connected THEN 'Raccordement requis.'
  WHEN public.kq_irrigation_geometry(p_plan,p_link.zone_id,p_link.station_id) IS DISTINCT FROM p_link.geometry
   THEN 'Plan modifié. Revalide la pose et le raccordement.'
 END;
$$;

CREATE FUNCTION public.kq_irrigation_take_input(p_user uuid,p_code text,p_count int,p_at timestamptz)
RETURNS boolean LANGUAGE plpgsql SET search_path='' AS $$
DECLARE picked int8multirange;
BEGIN
 SELECT public.kq_supply_first(units,p_count) INTO picked FROM public.kq_supply_free(p_user,p_at)
 WHERE code=p_code AND public.kq_supply_count(units)>=p_count;
 IF coalesce(public.kq_supply_count(picked),0)<>p_count THEN RETURN false; END IF;
 UPDATE public.kq_warehouse_input_stock SET quantity=quantity-p_count,remaining_units=remaining_units-picked
 WHERE user_id=p_user AND code=p_code AND quantity>=p_count AND remaining_units @> picked;
 RETURN FOUND;
END $$;

CREATE FUNCTION public.kq_irrigation_history(p_user uuid,p_at timestamptz,p_station text,p_zone text,
 p_kind text,p_litres int,p_doses int,p_reason text) RETURNS void LANGUAGE sql SET search_path='' AS $$
 INSERT INTO public.kq_warehouse_irrigation_history(user_id,occurred_at,station_id,zone_id,kind,litres,input_doses,reason)
 VALUES(p_user,p_at,p_station,p_zone,p_kind,p_litres,p_doses,p_reason);
$$;
CREATE FUNCTION public.kq_irrigation_pass_reason(p_plan jsonb,p_link public.kq_warehouse_irrigation_links,
 p_tank public.kq_warehouse_irrigation_tanks,p_kind text,p_area int) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT coalesce(public.kq_irrigation_link_reason(p_plan,p_link),CASE
  WHEN p_area>60 THEN 'Surface supérieure à la capacité de la cuve.'
  WHEN p_tank.litres IS NULL OR p_tank.litres=0 THEN 'Cuve vide. Prépare le prochain passage.'
  WHEN p_tank.kind<>p_kind THEN 'Recette différente dans la cuve.'
  WHEN p_kind='nutrition' AND NOT p_link.zone_id=ANY(p_tank.target_zones) THEN 'Aucun apport préparé pour cette zone.'
  WHEN p_tank.litres<p_area THEN 'Volume insuffisant pour irriguer toute la zone.'
 END);
$$;

CREATE FUNCTION public.kq_irrigation_queue(p_user uuid,p_plan jsonb,p_station text,p_zone text,p_kind text,p_at timestamptz,p_automatic boolean)
RETURNS text LANGUAGE plpgsql SET search_path='' AS $$
DECLARE link public.kq_warehouse_irrigation_links%ROWTYPE; tank public.kq_warehouse_irrigation_tanks%ROWTYPE;
 need record; issue text; starts timestamptz;
BEGIN
 SELECT * INTO link FROM public.kq_warehouse_irrigation_links WHERE user_id=p_user AND zone_id=p_zone AND station_id=p_station;
 SELECT * INTO tank FROM public.kq_warehouse_irrigation_tanks WHERE user_id=p_user AND station_id=p_station;
 SELECT * INTO need FROM public.kq_warehouse_care_needs(p_user,p_at) n WHERE n.zone_id=p_zone;
 IF NOT FOUND THEN RETURN 'Aucune culture active dans la zone.'; END IF;
 issue:=public.kq_irrigation_pass_reason(p_plan,link,tank,p_kind,need.area);
 IF issue IS NOT NULL THEN RETURN issue; END IF;
 IF EXISTS(SELECT FROM public.kq_warehouse_irrigation_cycles WHERE user_id=p_user AND zone_id=p_zone AND NOT finished)
 THEN RETURN 'Un passage est déjà en attente.'; END IF;
 IF p_kind='nutrition' THEN
  issue:=public.kq_irrigation_nutrition_reason(need.run_id,p_at,need.water);
  IF issue IS NOT NULL THEN RETURN issue; END IF;
 END IF;
 IF p_kind='water' AND need.water>need.target-(public.kq_warehouse_care_rules()->>'watchGap')::int
 THEN RETURN 'La culture est proche de sa consigne.'; END IF;
 SELECT greatest(p_at,max(ends_at)) INTO starts FROM public.kq_warehouse_irrigation_cycles
 WHERE user_id=p_user AND station_id=p_station AND NOT finished;
 INSERT INTO public.kq_warehouse_irrigation_cycles(user_id,station_id,zone_id,run_id,kind,starts_at,ends_at,automatic)
 VALUES(p_user,p_station,p_zone,need.run_id,p_kind,starts,starts+interval '14 seconds',p_automatic);
 RETURN NULL;
END $$;

CREATE OR REPLACE FUNCTION public.kq_warehouse_station_water_settle(p_user uuid,p_plan jsonb,p_at timestamptz)
RETURNS void LANGUAGE plpgsql SET search_path='' AS $$
DECLARE
 event record; link public.kq_warehouse_irrigation_links%ROWTYPE; tank public.kq_warehouse_irrigation_tanks%ROWTYPE;
 need record; issue text; supplied int;
BEGIN
 LOOP
  SELECT * INTO event FROM (
   SELECT id,station_id,zone_id,run_id,kind,ends_at AS at FROM public.kq_warehouse_irrigation_cycles
    WHERE user_id=p_user AND NOT finished AND ends_at<=p_at
   UNION ALL
   SELECT NULL,station_id,zone_id,NULL,program_kind,next_at FROM public.kq_warehouse_irrigation_links
    WHERE user_id=p_user AND next_at<=p_at
  ) due ORDER BY at,id NULLS LAST,station_id,zone_id LIMIT 1;
  EXIT WHEN NOT FOUND;
  IF event.id IS NULL THEN
   issue:=public.kq_irrigation_queue(p_user,p_plan,event.station_id,event.zone_id,event.kind,event.at,true);
   UPDATE public.kq_warehouse_irrigation_links SET
    next_at=CASE WHEN issue IS NULL OR issue IN ('La culture est proche de sa consigne.','Un passage est déjà en attente.',
     'Un apport récent couvre ce passage.')
     THEN event.at+interval '1 hour' END,
    block_reason=CASE WHEN issue NOT IN ('La culture est proche de sa consigne.','Un passage est déjà en attente.',
     'Un apport récent couvre ce passage.') THEN issue END
   WHERE user_id=p_user AND zone_id=event.zone_id;
   IF issue IS NOT NULL AND issue NOT IN ('La culture est proche de sa consigne.','Un passage est déjà en attente.',
    'Un apport récent couvre ce passage.') THEN
    PERFORM public.kq_irrigation_history(p_user,event.at,event.station_id,event.zone_id,'blocked',0,0,issue);
   END IF;
  ELSE
   SELECT * INTO link FROM public.kq_warehouse_irrigation_links WHERE user_id=p_user AND zone_id=event.zone_id AND station_id=event.station_id;
   SELECT * INTO tank FROM public.kq_warehouse_irrigation_tanks WHERE user_id=p_user AND station_id=event.station_id;
   SELECT * INTO need FROM public.kq_warehouse_care_needs(p_user,event.at) n WHERE n.run_id=event.run_id AND n.zone_id=event.zone_id;
   supplied:=0;
   IF NOT FOUND THEN issue:='Culture terminée ou remplacée.';
   ELSE
    issue:=public.kq_irrigation_pass_reason(p_plan,link,tank,event.kind,need.area);
    IF issue IS NULL AND event.kind='nutrition' THEN
     issue:=public.kq_irrigation_nutrition_reason(need.run_id,event.at,need.water);
    END IF;
    IF issue IS NULL AND need.water>need.target-(public.kq_warehouse_care_rules()->>'watchGap')::int AND event.kind='water'
     THEN issue:='La culture est proche de sa consigne.'; END IF;
   END IF;
   IF issue IS NULL THEN
    supplied:=need.area;
    UPDATE public.kq_warehouse_irrigation_tanks SET litres=litres-supplied,
     target_zones=CASE WHEN kind='nutrition' THEN array_remove(target_zones,event.zone_id) ELSE target_zones END
    WHERE user_id=p_user AND station_id=event.station_id;
    PERFORM public.kq_warehouse_care_apply_water(event.run_id,event.at,need.water,need.target,supplied,need.area);
    IF event.kind='nutrition' THEN
     UPDATE public.kq_runs SET warehouse_nutrition_at=event.at,warehouse_nutrition_product=tank.product_code WHERE id=event.run_id;
    END IF;
   END IF;
   UPDATE public.kq_warehouse_irrigation_cycles SET finished=true,reason=issue WHERE user_id=p_user AND id=event.id;
   PERFORM public.kq_irrigation_history(p_user,event.at,event.station_id,event.zone_id,
    CASE WHEN issue IS NULL THEN 'distributed' ELSE 'blocked' END,supplied,
    CASE WHEN issue IS NULL AND event.kind='nutrition' THEN 1 ELSE 0 END,issue);
  END IF;
 END LOOP;
END $$;

CREATE FUNCTION public.kq_irrigation_snapshot(p_user uuid,p_plan jsonb,p_at timestamptz) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 WITH zones AS (
  SELECT z->>'id' AS id,public.kq_irrigation_line_units(z) AS required
   FROM jsonb_array_elements(p_plan->'zones') z WHERE z->'active'='true'::jsonb
 ), links AS (
  SELECT z.id,z.required,l.*,public.kq_irrigation_link_reason(p_plan,l) AS issue
   FROM zones z LEFT JOIN public.kq_warehouse_irrigation_links l ON l.user_id=p_user AND l.zone_id=z.id
 ), stations AS (
  SELECT s->>'id' AS id,(s->>'x')::int AS x,(s->>'y')::int AS y
   FROM jsonb_array_elements(p_plan->'stationPlacements') s WHERE s->>'code'='SIM-WATER-03'
 ), supplies AS (
  SELECT code,public.kq_supply_count(units) AS count FROM public.kq_supply_free(p_user,p_at)
   WHERE code IN ('WAREHOUSE-NUTRITION-BASE','WAREHOUSE-NUTRITION-SUPPLEMENT')
 ), cycles AS (
  SELECT * FROM public.kq_warehouse_irrigation_cycles WHERE user_id=p_user
   ORDER BY finished,ends_at DESC LIMIT 100
 ), history AS (
  SELECT * FROM public.kq_warehouse_irrigation_history WHERE user_id=p_user
   ORDER BY occurred_at DESC,id LIMIT 80
 )
 SELECT jsonb_build_object(
  'cashCents',(SELECT cash_cents FROM public.kq_equipment_wallets WHERE user_id=p_user),
  'lineUnitsOwned',coalesce((SELECT owned FROM public.kq_warehouse_irrigation_lines WHERE user_id=p_user),0),
  'lineUnitsAvailable',public.kq_irrigation_available_lines(p_user),
  'linePriceCents',public.kq_warehouse_retail_price('SIM-WATER-02'),
  'spareInjectors',(SELECT count(*) FROM public.kq_warehouse_injectors WHERE user_id=p_user AND station_id IS NULL),
  'nutritionDosesAvailable',coalesce((SELECT sum(count) FROM supplies),0),
  'nutritionStock',jsonb_build_object(
   'WAREHOUSE-NUTRITION-BASE',coalesce((SELECT count FROM supplies WHERE code='WAREHOUSE-NUTRITION-BASE'),0),
   'WAREHOUSE-NUTRITION-SUPPLEMENT',coalesce((SELECT count FROM supplies WHERE code='WAREHOUSE-NUTRITION-SUPPLEMENT'),0)),
  'nutritionReserved',jsonb_build_object(
   'WAREHOUSE-NUTRITION-BASE',coalesce((SELECT s.quantity-coalesce(f.count,0)
    FROM public.kq_warehouse_input_stock s LEFT JOIN supplies f USING(code)
    WHERE s.user_id=p_user AND s.code='WAREHOUSE-NUTRITION-BASE'),0),
   'WAREHOUSE-NUTRITION-SUPPLEMENT',coalesce((SELECT s.quantity-coalesce(f.count,0)
    FROM public.kq_warehouse_input_stock s LEFT JOIN supplies f USING(code)
    WHERE s.user_id=p_user AND s.code='WAREHOUSE-NUTRITION-SUPPLEMENT'),0)),
  'stations',coalesce((SELECT jsonb_agg(jsonb_build_object('stationId',s.id,'x',s.x,'y',s.y,'capacityLitres',60,
   'injectorInstalled',i.id IS NOT NULL,'preparationWorkHours',CASE WHEN i.id IS NULL THEN .5 ELSE 0 END,
   'remainingLitres',coalesce(t.litres,0),'inputDoses',coalesce(t.input_doses,0),'recipe',t.kind,'productCode',t.product_code,
   'status',CASE WHEN t.litres>0 THEN 'ready' WHEN t.kind='nutrition' THEN 'cleaning' ELSE 'empty' END,
   'nextAt',least((SELECT min(l.next_at) FROM links l WHERE l.station_id=s.id),
    (SELECT min(c.starts_at) FROM cycles c WHERE c.station_id=s.id AND NOT c.finished AND c.starts_at>p_at))) ORDER BY s.id)
   FROM stations s LEFT JOIN public.kq_warehouse_irrigation_tanks t ON t.user_id=p_user AND t.station_id=s.id
   LEFT JOIN public.kq_warehouse_injectors i ON i.user_id=p_user AND i.station_id=s.id),'[]'::jsonb),
  'zones',coalesce((SELECT jsonb_agg(jsonb_build_object('zoneId',l.id,'stationId',l.station_id,
   'route',CASE WHEN l.issue IS NULL THEN l.geometry->'route' END,
   'lineUnits',coalesce(l.line_units,0),'requiredLineUnits',l.required,'programEnabled',l.program_kind IS NOT NULL,
   'programKind',l.program_kind,'nextAt',l.next_at,'reason',coalesce(l.issue,l.block_reason),
   'lastNutritionAt',(SELECT max(r.warehouse_nutrition_at) FROM public.kq_runs r WHERE r.user_id=p_user
     AND r.warehouse_zone_id=l.id AND r.status='active'),
   'lastNutritionProduct',(SELECT r.warehouse_nutrition_product FROM public.kq_runs r WHERE r.user_id=p_user
     AND r.warehouse_zone_id=l.id AND r.status='active' ORDER BY r.warehouse_nutrition_at DESC NULLS LAST,r.id LIMIT 1),
   'status',CASE WHEN l.zone_id IS NULL THEN 'manual' WHEN l.line_units<l.required THEN 'incomplete'
     WHEN public.kq_irrigation_geometry(p_plan,l.id,l.station_id) IS DISTINCT FROM l.geometry THEN 'invalid'
     WHEN l.issue IS NULL THEN 'connected' ELSE 'laid' END) ORDER BY l.id) FROM links l),'[]'::jsonb),
  'cycles',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'stationId',station_id,'zoneId',zone_id,
   'startsAt',starts_at,'endsAt',ends_at,'reason',reason,'status',CASE
    WHEN finished THEN CASE WHEN reason IS NULL THEN 'completed' ELSE 'blocked' END
    WHEN starts_at>p_at THEN 'queued' ELSE 'running' END) ORDER BY starts_at,id) FROM cycles),'[]'::jsonb),
  'history',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'at',occurred_at,'stationId',station_id,
   'zoneId',zone_id,'kind',kind,'waterLitres',litres,'inputDoses',input_doses,'reason',reason) ORDER BY occurred_at DESC,id)
   FROM history),'[]'::jsonb));
$$;

CREATE FUNCTION public.kq_irrigation_interrupt(p_user uuid,p_station text,p_zone text,p_at timestamptz,p_reason text,p_automatic_only boolean)
RETURNS void LANGUAGE sql SET search_path='' AS $$
 WITH interrupted AS (
  UPDATE public.kq_warehouse_irrigation_cycles c SET finished=true,reason=p_reason
   WHERE user_id=p_user AND station_id=p_station AND (p_zone IS NULL OR zone_id=p_zone)
    AND NOT finished AND (NOT p_automatic_only OR c.automatic)
   RETURNING station_id,zone_id
 )
 INSERT INTO public.kq_warehouse_irrigation_history(user_id,occurred_at,station_id,zone_id,kind,reason)
 SELECT p_user,p_at,station_id,zone_id,'blocked',p_reason FROM interrupted;
$$;

CREATE FUNCTION public.kq_irrigation_refresh(p_user uuid,p_station text,p_at timestamptz) RETURNS void
LANGUAGE sql SET search_path='' AS $$
 UPDATE public.kq_warehouse_irrigation_links l SET next_at=p_at+interval '30 seconds',block_reason=NULL
 WHERE l.user_id=p_user AND l.station_id=p_station AND l.connected AND l.program_kind IS NOT NULL
  AND l.next_at IS NULL;
$$;

CREATE FUNCTION public.kq_irrigation_command(p_user uuid,p_plan jsonb,p_command jsonb,p_request uuid,p_at timestamptz)
RETURNS void LANGUAGE plpgsql SET search_path='' AS $$
DECLARE
 action text:=p_command->>'action'; station text:=p_command->>'stationId'; zone text:=p_command->>'zoneId';
 kind text:=coalesce(p_command->>'kind','water'); sku text; zone_ids text[]; geometry jsonb;
 tank public.kq_warehouse_irrigation_tanks%ROWTYPE; link public.kq_warehouse_irrigation_links%ROWTYPE;
 units int; prior_units int; total int; target_zone text; need record; issue text; first_issue text; queued int:=0;
BEGIN
 IF action='buy-lines' THEN
  IF jsonb_typeof(p_command->'quantity') IS DISTINCT FROM 'number'
   OR NOT coalesce((p_command->>'quantity') ~ '^[1-9][0-9]{0,3}$',false) THEN RAISE EXCEPTION 'kq_care_order_invalid'; END IF;
  units:=(p_command->>'quantity')::int;
  IF units>1000 THEN RAISE EXCEPTION 'kq_care_order_invalid'; END IF;
  total:=units*public.kq_warehouse_retail_price('SIM-WATER-02');
  IF p_command->'expectedCents' IS DISTINCT FROM to_jsonb(total) THEN RAISE EXCEPTION 'kq_irrigation_price'; END IF;
  IF p_command->'expectedLineUnitsOwned' IS DISTINCT FROM to_jsonb(
   coalesce((SELECT owned FROM public.kq_warehouse_irrigation_lines WHERE user_id=p_user),0))
   THEN RAISE EXCEPTION 'kq_irrigation_line_stock_changed'; END IF;
  PERFORM public.kq_treasury_initialize(p_user);
  UPDATE public.kq_equipment_wallets SET cash_cents=cash_cents-total,updated_at=p_at WHERE user_id=p_user AND cash_cents>=total;
  IF NOT FOUND THEN RAISE EXCEPTION 'kq_irrigation_cash'; END IF;
  PERFORM public.kq_treasury_pair(p_user,'culture-input','irrigation-lines:'||p_request::text,p_at,
   'expense_other','suspense',total,'Lignes Micro-Drip');
  INSERT INTO public.kq_warehouse_irrigation_lines AS l(user_id,owned,legacy_units) VALUES(p_user,units,0)
   ON CONFLICT(user_id) DO UPDATE SET owned=l.owned+excluded.owned;
  RETURN;
 END IF;
 IF action='station' THEN RAISE EXCEPTION 'kq_irrigation_legacy'; END IF;
 IF action NOT IN ('release-lines','disconnect') AND public.kq_irrigation_station(p_plan,station) IS NULL
  THEN RAISE EXCEPTION 'kq_care_order_station'; END IF;
 SELECT * INTO link FROM public.kq_warehouse_irrigation_links WHERE user_id=p_user AND zone_id=zone;
 IF action IN ('lay-lines','connect','disconnect','release-lines','program') THEN
  IF action NOT IN ('release-lines','disconnect') AND public.kq_irrigation_zone(p_plan,zone) IS NULL
   THEN RAISE EXCEPTION 'kq_care_order_zone'; END IF;
  IF link.station_id IS NOT NULL AND link.station_id<>station THEN RAISE EXCEPTION 'kq_irrigation_other_station'; END IF;
  geometry:=public.kq_irrigation_geometry(p_plan,zone,station);
 END IF;
 CASE action
 WHEN 'lay-lines' THEN
  IF geometry IS NULL THEN RAISE EXCEPTION 'kq_irrigation_route'; END IF;
  units:=public.kq_irrigation_line_units(public.kq_irrigation_zone(p_plan,zone));
  prior_units:=coalesce(link.line_units,0);
  IF units-prior_units>public.kq_irrigation_available_lines(p_user) THEN RAISE EXCEPTION 'kq_irrigation_lines'; END IF;
  INSERT INTO public.kq_warehouse_irrigation_links AS l(user_id,zone_id,station_id,line_units,geometry)
  VALUES(p_user,zone,station,units,geometry)
  ON CONFLICT(user_id,zone_id) DO UPDATE SET line_units=excluded.line_units,geometry=excluded.geometry,
   connected=false,program_kind=NULL,next_at=NULL,block_reason=NULL
  WHERE l.geometry IS DISTINCT FROM excluded.geometry OR l.line_units<>excluded.line_units;
  IF FOUND AND prior_units>0 THEN
   PERFORM public.kq_irrigation_interrupt(p_user,station,zone,p_at,'Lignes reconfigurées avant le passage.',false);
  END IF;
 WHEN 'release-lines' THEN
  DELETE FROM public.kq_warehouse_irrigation_links WHERE user_id=p_user AND zone_id=zone;
  PERFORM public.kq_irrigation_interrupt(p_user,station,zone,p_at,'Lignes retirées avant le passage.',false);
 WHEN 'connect' THEN
  IF link.line_units IS NULL OR link.line_units<public.kq_irrigation_line_units(public.kq_irrigation_zone(p_plan,zone))
   OR link.geometry IS DISTINCT FROM geometry THEN RAISE EXCEPTION 'kq_irrigation_lines'; END IF;
  UPDATE public.kq_warehouse_irrigation_links SET connected=true,block_reason=NULL WHERE user_id=p_user AND zone_id=zone;
 WHEN 'disconnect' THEN
  UPDATE public.kq_warehouse_irrigation_links SET connected=false,program_kind=NULL,next_at=NULL,block_reason=NULL
   WHERE user_id=p_user AND zone_id=zone;
  PERFORM public.kq_irrigation_interrupt(p_user,station,zone,p_at,'Zone déconnectée avant le passage.',false);
 WHEN 'fill','cycle' THEN
  IF jsonb_typeof(p_command->'zoneIds') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'kq_care_order_invalid'; END IF;
  IF jsonb_array_length(p_command->'zoneIds') NOT BETWEEN 1 AND 52
   OR EXISTS(SELECT FROM jsonb_array_elements(p_command->'zoneIds') z WHERE jsonb_typeof(z)<>'string')
  THEN RAISE EXCEPTION 'kq_care_order_invalid'; END IF;
  zone_ids:=ARRAY(SELECT jsonb_array_elements_text(p_command->'zoneIds'));
  IF cardinality(zone_ids)<>(SELECT count(DISTINCT z) FROM unnest(zone_ids) z) THEN RAISE EXCEPTION 'kq_care_order_invalid'; END IF;
  SELECT * INTO tank FROM public.kq_warehouse_irrigation_tanks WHERE user_id=p_user AND station_id=station;
  IF action='cycle' THEN
   IF tank.kind IS NULL OR tank.litres=0 THEN RAISE EXCEPTION 'kq_irrigation_empty'; END IF;
   FOREACH target_zone IN ARRAY zone_ids LOOP
    issue:=public.kq_irrigation_queue(p_user,p_plan,station,target_zone,tank.kind,p_at,false);
    IF issue IS NULL THEN queued:=queued+1;
    ELSE
     first_issue:=coalesce(first_issue,issue);
     PERFORM public.kq_irrigation_history(p_user,p_at,station,target_zone,'blocked',0,0,issue);
    END IF;
   END LOOP;
   IF queued=0 AND first_issue='Pose des lignes requise.' THEN RAISE EXCEPTION 'kq_irrigation_lines'; END IF;
  ELSE
   IF kind NOT IN ('water','nutrition') THEN RAISE EXCEPTION 'kq_care_order_invalid'; END IF;
   sku:=CASE WHEN kind='nutrition' THEN coalesce(p_command->>'productCode','WAREHOUSE-NUTRITION-BASE') END;
   IF sku IS NOT NULL AND sku NOT IN ('WAREHOUSE-NUTRITION-BASE','WAREHOUSE-NUTRITION-SUPPLEMENT')
    OR kind='water' AND p_command ? 'productCode' THEN RAISE EXCEPTION 'kq_irrigation_input'; END IF;
   IF tank.kind='nutrition' OR coalesce(tank.litres,0)>0 AND kind='nutrition'
    THEN RAISE EXCEPTION 'kq_irrigation_flush'; END IF;
   total:=0;
   FOREACH target_zone IN ARRAY zone_ids LOOP
    SELECT * INTO link FROM public.kq_warehouse_irrigation_links WHERE user_id=p_user AND zone_id=target_zone AND station_id=station;
    IF public.kq_irrigation_link_reason(p_plan,link) IS NOT NULL THEN RAISE EXCEPTION 'kq_irrigation_connection'; END IF;
    SELECT * INTO need FROM public.kq_warehouse_care_needs(p_user,p_at) n WHERE n.zone_id=target_zone;
    IF NOT FOUND THEN RAISE EXCEPTION 'kq_care_order_zone'; END IF;
    IF need.area>60 THEN RAISE EXCEPTION 'kq_irrigation_capacity'; END IF;
    IF kind='nutrition' AND public.kq_irrigation_nutrition_reason(need.run_id,p_at,need.water) IS NOT NULL
     THEN RAISE EXCEPTION 'kq_irrigation_nutrition_need'; END IF;
    total:=total+need.area;
   END LOOP;
   IF kind='nutrition' AND total>60 THEN RAISE EXCEPTION 'kq_irrigation_capacity'; END IF;
   IF kind='nutrition' AND NOT EXISTS(SELECT FROM public.kq_warehouse_injectors i WHERE i.user_id=p_user AND i.station_id=station) THEN
    IF public.kq_warehouse_actor_cleaning_until(p_user,'player',p_at) IS NOT NULL
     OR EXISTS(SELECT FROM public.kq_staff_accounts s CROSS JOIN LATERAL jsonb_array_elements(s.state->'tasks') t
      WHERE s.user_id=p_user AND t->>'employeeId'='player' AND t->>'status'='running'
       AND (t->>'startedAt')::timestamptz<=p_at AND (t->>'completesAt')::timestamptz>p_at)
     OR EXISTS(SELECT FROM public.kq_processing_jobs j CROSS JOIN LATERAL jsonb_array_elements(j.segments) s
      WHERE j.user_id=p_user AND coalesce(s#>>'{actor,id}','player')='player'
       AND (s->>'startedAt')::timestamptz<=p_at AND (s->>'readyAt')::timestamptz>p_at)
    THEN RAISE EXCEPTION 'kq_preparation_operator_busy'; END IF;
    PERFORM public.kq_player_work_charge_at(p_user,.5,p_at);
   END IF;
   IF kind='nutrition' AND NOT public.kq_irrigation_take_input(p_user,sku,cardinality(zone_ids),p_at)
    THEN RAISE EXCEPTION 'kq_irrigation_stock'; END IF;
   units:=CASE WHEN kind='water' THEN 60 ELSE total END;
   INSERT INTO public.kq_warehouse_irrigation_tanks AS t(user_id,station_id,kind,product_code,litres,target_zones)
   VALUES(p_user,station,kind,sku,units,zone_ids)
   ON CONFLICT(user_id,station_id) DO UPDATE SET kind=excluded.kind,product_code=excluded.product_code,
    litres=excluded.litres,target_zones=excluded.target_zones;
   PERFORM public.kq_irrigation_history(p_user,p_at,station,NULL,'prepared',units-coalesce(tank.litres,0),
    CASE WHEN kind='nutrition' THEN cardinality(zone_ids) ELSE 0 END,NULL);
   PERFORM public.kq_irrigation_refresh(p_user,station,p_at);
  END IF;
 WHEN 'flush' THEN
  PERFORM public.kq_irrigation_interrupt(p_user,station,NULL,p_at,'Cuve vidangée avant le passage.',false);
  DELETE FROM public.kq_warehouse_irrigation_tanks WHERE user_id=p_user AND station_id=station RETURNING * INTO tank;
  IF FOUND THEN PERFORM public.kq_irrigation_history(p_user,p_at,station,NULL,'discarded',tank.litres,tank.input_doses,'Cuve vidangée et rincée.'); END IF;
  UPDATE public.kq_warehouse_irrigation_links SET next_at=NULL,block_reason='Cuve vide. Prépare le prochain passage.'
   WHERE user_id=p_user AND station_id=station AND program_kind IS NOT NULL;
 WHEN 'program' THEN
  IF jsonb_typeof(p_command->'enabled') IS DISTINCT FROM 'boolean' OR kind NOT IN ('water','nutrition')
   THEN RAISE EXCEPTION 'kq_care_order_invalid'; END IF;
  IF (p_command->>'enabled')::boolean THEN
   IF public.kq_irrigation_link_reason(p_plan,link) IS NOT NULL THEN RAISE EXCEPTION 'kq_irrigation_connection'; END IF;
   SELECT * INTO need FROM public.kq_warehouse_care_needs(p_user,p_at) n WHERE n.zone_id=zone;
   IF NOT FOUND THEN RAISE EXCEPTION 'kq_care_order_zone'; END IF;
   SELECT * INTO tank FROM public.kq_warehouse_irrigation_tanks WHERE user_id=p_user AND station_id=station;
   issue:=public.kq_irrigation_pass_reason(p_plan,link,tank,kind,need.area);
   UPDATE public.kq_warehouse_irrigation_links SET program_kind=kind,
    next_at=CASE WHEN issue IS NULL THEN p_at+interval '30 seconds' END,block_reason=issue
    WHERE user_id=p_user AND zone_id=zone AND (program_kind IS DISTINCT FROM kind OR next_at IS NULL);
  ELSE
   UPDATE public.kq_warehouse_irrigation_links SET program_kind=NULL,next_at=NULL,block_reason=NULL WHERE user_id=p_user AND zone_id=zone;
   PERFORM public.kq_irrigation_interrupt(p_user,station,zone,p_at,'Programme arrêté avant le passage.',true);
  END IF;
 ELSE RAISE EXCEPTION 'kq_care_order_invalid';
 END CASE;
END $$;

ALTER FUNCTION public.rpc_kq_warehouse_care_orders(uuid,jsonb) RENAME TO kq_warehouse_manual_care_orders;
REVOKE ALL ON FUNCTION public.kq_warehouse_manual_care_orders(uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.rpc_kq_warehouse_care_orders(p_user_id uuid,p_command jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 plan jsonb; at timestamptz; action text:=p_command->>'action'; request uuid; previous jsonb;
 result jsonb; network jsonb;
BEGIN
 IF p_user_id IS NULL OR (p_command IS NOT NULL AND jsonb_typeof(p_command) IS DISTINCT FROM 'object')
  THEN RAISE EXCEPTION 'kq_care_order_invalid'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 SELECT state INTO plan FROM public.kq_warehouse_layouts WHERE user_id=p_user_id;
 IF action IN ('buy-lines','lay-lines','release-lines','connect','disconnect','fill','flush','cycle','program','station') THEN
  IF NOT EXISTS(SELECT FROM public.kq_equipment_wallets WHERE user_id=p_user_id) THEN RAISE EXCEPTION 'kq_care_order_profile'; END IF;
  IF NOT coalesce(p_command->>'requestKey' ~* '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$',false)
   THEN RAISE EXCEPTION 'kq_care_order_invalid'; END IF;
  request:=(p_command->>'requestKey')::uuid;
  SELECT command INTO previous FROM public.kq_warehouse_preparation_receipts WHERE user_id=p_user_id AND request_key=request;
  IF FOUND AND previous IS DISTINCT FROM p_command THEN RAISE EXCEPTION 'kq_care_order_conflict'; END IF;
  IF NOT FOUND THEN
   at:=clock_timestamp();
   PERFORM public.kq_warehouse_care_settle(p_user_id,plan,at,false);
   PERFORM public.kq_irrigation_command(p_user_id,plan,p_command,request,at);
   INSERT INTO public.kq_warehouse_preparation_receipts(user_id,request_key,command) VALUES(p_user_id,request,p_command);
  END IF;
  result:=public.kq_warehouse_manual_care_orders(p_user_id,NULL);
 ELSE
  result:=public.kq_warehouse_manual_care_orders(p_user_id,p_command);
 END IF;
 at:=(result->>'serverNow')::timestamptz;
 network:=public.kq_irrigation_snapshot(p_user_id,plan,at);
 RETURN result||jsonb_build_object('network',network,
  'programs',coalesce((SELECT jsonb_agg(jsonb_build_object('stationId',z->'stationId','zoneId',z->'zoneId',
    'status',CASE WHEN z->>'reason' IS NULL THEN 'scheduled' ELSE 'blocked' END,'reason',z->'reason'))
    FROM jsonb_array_elements(network->'zones') z WHERE (z->>'programEnabled')::boolean),'[]'::jsonb),
  'needs',coalesce((SELECT jsonb_agg(n||jsonb_build_object(
    'stageIndex',coalesce((leader.state->>'stageIndex')::int,0),
    'status',CASE WHEN (n->>'waterPercent')::int>=90 THEN 'excess' ELSE n->>'status' END,
    'pending',coalesce(n->>'pending',CASE WHEN EXISTS(
     SELECT FROM public.kq_warehouse_irrigation_links l WHERE l.user_id=p_user_id AND l.zone_id=n->>'zoneId' AND l.next_at IS NOT NULL
     UNION ALL SELECT FROM public.kq_warehouse_irrigation_cycles c WHERE c.user_id=p_user_id AND c.run_id=r.id AND NOT c.finished
    ) THEN 'scheduled' END),
    'nutritionStatus',CASE WHEN public.kq_irrigation_nutrition_recent(r.id,at) THEN 'recent'
      WHEN public.kq_irrigation_nutrition_reason(r.id,at,(n->>'waterPercent')::int) IS NULL THEN 'due' ELSE 'unavailable' END,
    'nutritionAvailable',CASE WHEN public.kq_irrigation_nutrition_reason(r.id,at,(n->>'waterPercent')::int) IS NOT NULL
     OR EXISTS(SELECT FROM public.kq_warehouse_cleaning_work w WHERE w.user_id=p_user_id AND w.run_id=r.id
      AND w.step='nutrition' AND w.care_status IN ('queued','active')) THEN 0
      ELSE (network->>'nutritionDosesAvailable')::bigint END
    ) ORDER BY n->>'zoneId')
    FROM jsonb_array_elements(result->'needs') n JOIN public.kq_runs r ON r.id=(n->>'runId')::uuid
    JOIN public.kq_runs leader ON leader.id=coalesce((r.state#>>'{campaign,leaderRunId}')::uuid,r.id)),'[]'::jsonb),
  'missions',coalesce((SELECT jsonb_agg(m||jsonb_build_object('actorId',w.actor) ORDER BY ord)
   FROM jsonb_array_elements(result->'missions') WITH ORDINALITY AS missions(m,ord)
   JOIN public.kq_warehouse_cleaning_work w ON w.user_id=p_user_id AND w.request_key=(m->>'id')::uuid),'[]'::jsonb));
END $$;

CREATE FUNCTION public.kq_irrigation_layout_changed() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE plan jsonb; removed record; changed record; at timestamptz:=clock_timestamp();
BEGIN
 IF TG_OP='UPDATE' THEN plan:=NEW.state; END IF;
 -- Execute time already elapsed against the layout that was valid then.
 PERFORM public.kq_warehouse_care_settle(OLD.user_id,OLD.state,at,false);
 FOR changed IN SELECT l.station_id,l.zone_id,public.kq_irrigation_link_reason(plan,l) AS issue
  FROM public.kq_warehouse_irrigation_links l WHERE l.user_id=OLD.user_id
 LOOP
  IF changed.issue IS NOT NULL THEN
   PERFORM public.kq_irrigation_interrupt(OLD.user_id,changed.station_id,changed.zone_id,at,changed.issue,false);
  END IF;
 END LOOP;
 FOR removed IN
  DELETE FROM public.kq_warehouse_irrigation_tanks t WHERE t.user_id=OLD.user_id
   AND public.kq_irrigation_station(plan,t.station_id) IS NULL RETURNING *
 LOOP
  PERFORM public.kq_irrigation_history(OLD.user_id,at,removed.station_id,NULL,'discarded',removed.litres,
   removed.input_doses,'Centrale retirée du plan.');
 END LOOP;
 DELETE FROM public.kq_warehouse_irrigation_links l WHERE l.user_id=OLD.user_id
  AND (public.kq_irrigation_station(plan,l.station_id) IS NULL
   OR NOT EXISTS(SELECT FROM jsonb_array_elements(plan->'zones') z WHERE z->>'id'=l.zone_id));
 UPDATE public.kq_warehouse_irrigation_links l SET next_at=NULL,block_reason=public.kq_irrigation_link_reason(plan,l)
  WHERE l.user_id=OLD.user_id AND public.kq_irrigation_link_reason(plan,l) IS NOT NULL;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_irrigation_layout_changed AFTER UPDATE OF state OR DELETE ON public.kq_warehouse_layouts
 FOR EACH ROW EXECUTE FUNCTION public.kq_irrigation_layout_changed();

REVOKE ALL ON FUNCTION public.kq_irrigation_station(jsonb,text),public.kq_irrigation_zone(jsonb,text),public.kq_irrigation_route(jsonb,text,text),
 public.kq_irrigation_geometry(jsonb,text,text),public.kq_irrigation_line_units(jsonb),
 public.kq_irrigation_available_lines(uuid),public.kq_irrigation_link_reason(jsonb,public.kq_warehouse_irrigation_links),
 public.kq_irrigation_take_input(uuid,text,int,timestamptz),public.kq_irrigation_history(uuid,timestamptz,text,text,text,int,int,text),
 public.kq_irrigation_pass_reason(jsonb,public.kq_warehouse_irrigation_links,public.kq_warehouse_irrigation_tanks,text,int),
 public.kq_irrigation_queue(uuid,jsonb,text,text,text,timestamptz,boolean),public.kq_irrigation_snapshot(uuid,jsonb,timestamptz),
 public.kq_irrigation_interrupt(uuid,text,text,timestamptz,text,boolean),
 public.kq_irrigation_refresh(uuid,text,timestamptz),public.kq_irrigation_command(uuid,jsonb,jsonb,uuid,timestamptz),
 public.kq_irrigation_layout_changed(),public.rpc_kq_warehouse_care_orders(uuid,jsonb)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_warehouse_care_orders(uuid,jsonb) TO service_role;


CREATE FUNCTION pg_temp.kq_irrigation_patch(p_target regprocedure,p_anchor text,p_change text) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE body text:=replace(pg_get_functiondef(p_target),chr(13),'');
BEGIN
 IF (length(body)-length(replace(body,p_anchor,'')))/length(p_anchor)<>1
 THEN RAISE EXCEPTION 'irrigation_migration_anchor: % (%)',p_target,p_anchor; END IF;
 EXECUTE replace(body,p_anchor,p_change);
END $$;

-- A manual visit loads water or prepares its dose at the entrance before
-- walking out to the target, including successive visits to the same zone.
CREATE OR REPLACE FUNCTION public.kq_warehouse_care_travel_seconds(p_plan jsonb,p_zone text,p_previous text) RETURNS int
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT greatest(2,ceil((public.kq_warehouse_zone_walk_distance(p_plan,p_zone)
  +coalesce(public.kq_warehouse_zone_walk_distance(p_plan,p_previous),0))
  /(public.kq_warehouse_care_rules()->>'walkMetersPerSecond')::numeric))::int;
$$;

SELECT pg_temp.kq_irrigation_patch('public.kq_supply_free(uuid,timestamptz)',
 $anchor$SELECT 'WAREHOUSE-NUTRITION-BASE'::text AS code,w.input_units AS held_units$anchor$,
 $change$SELECT w.nutrition_product AS code,w.input_units AS held_units$change$);
SELECT pg_temp.kq_irrigation_patch('public.kq_supply_free(uuid,timestamptz)',
 $anchor$JOIN public.kq_supply_runs(p_user) r ON r.run_id=w.run_id AND r.live$anchor$,
 $change$JOIN public.kq_runs r ON r.id=w.run_id AND r.user_id=p_user AND r.status='active'$change$);
SELECT pg_temp.kq_irrigation_patch('public.kq_warehouse_consume_inputs(uuid,uuid,jsonb)',
 $anchor$IF item.key='WAREHOUSE-NUTRITION-BASE' AND EXISTS($anchor$,
 $change$IF item.key IN ('WAREHOUSE-NUTRITION-BASE','WAREHOUSE-NUTRITION-SUPPLEMENT') AND EXISTS($change$);

CREATE FUNCTION public.kq_irrigation_nutrition_recent(p_run uuid,p_at timestamptz) RETURNS boolean
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT coalesce((SELECT warehouse_nutrition_at>p_at-interval '4 hours' FROM public.kq_runs WHERE id=p_run),false);
$$;
CREATE FUNCTION public.kq_irrigation_nutrition_reason(p_run uuid,p_at timestamptz,p_water int) RETURNS text
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT CASE
  WHEN p_water>=90 THEN 'Substrat trop humide. Vérifie le drainage.'
  WHEN public.kq_irrigation_nutrition_recent(r.id,p_at) THEN 'Un apport récent couvre ce passage.'
  WHEN coalesce((leader.state->>'stageIndex')::int,0)=0 THEN 'Attends le début de la croissance.'
 END
 FROM public.kq_runs r JOIN public.kq_runs leader ON leader.id=coalesce((r.state#>>'{campaign,leaderRunId}')::uuid,r.id)
 WHERE r.id=p_run;
$$;

-- Manual work reserves named physical units at quotation and completion,
-- independently of the seed date. Unprepared doses stay reusable.
DO $migration$
DECLARE body text:=replace(pg_get_functiondef('public.kq_warehouse_care_quote(uuid,jsonb,text,jsonb,timestamptz)'::regprocedure),chr(13),'');
BEGIN
 body:=replace(body,'CREATE OR REPLACE FUNCTION public.kq_warehouse_care_quote(',
  'CREATE FUNCTION public.kq_warehouse_care_quote(');
 body:=replace(body,'p_at timestamp with time zone)','p_at timestamp with time zone, p_product text)');
 EXECUTE body;
END $migration$;
SELECT pg_temp.kq_irrigation_patch('public.kq_warehouse_care_quote(uuid,jsonb,text,jsonb,timestamptz,text)',
 $anchor$IF p_kind IS NULL OR p_kind NOT IN ('water','nutrition')$anchor$,
 $change$IF p_kind IS NULL OR p_kind NOT IN ('water','nutrition')
  OR (p_product IS NOT NULL AND (p_kind<>'nutrition' OR p_product NOT IN ('WAREHOUSE-NUTRITION-BASE','WAREHOUSE-NUTRITION-SUPPLEMENT')))$change$);
SELECT pg_temp.kq_irrigation_patch('public.kq_warehouse_care_quote(uuid,jsonb,text,jsonb,timestamptz,text)',
 $anchor$ELSIF candidate.nutrition_available<=0 THEN reason:='Aucune dose compatible disponible pour ce cycle';
  ELSE
   IF NOT isempty(candidate.nutrition_units) THEN
    IF isempty(candidate.nutrition_units-reserved) THEN reason:='Stock insuffisant pour toutes les zones sélectionnées';
    ELSE unit:=public.kq_supply_first(candidate.nutrition_units-reserved,1); END IF;
   END IF;
   IF reason IS NULL THEN doses:=1; reserved:=reserved+unit; END IF;$anchor$,
 $change$ELSIF public.kq_irrigation_nutrition_reason(candidate.run_id,p_at,candidate.water) IS NOT NULL
  THEN reason:=public.kq_irrigation_nutrition_reason(candidate.run_id,p_at,candidate.water);
  ELSE
   SELECT public.kq_supply_first(f.units-reserved,1) INTO unit FROM public.kq_supply_free(p_user,p_at) f
    WHERE f.code=coalesce(p_product,'WAREHOUSE-NUTRITION-BASE') AND NOT isempty(f.units-reserved);
   IF coalesce(isempty(unit),true) THEN reason:='Aucune dose compatible disponible pour cette zone'; unit:='{}';
   ELSE doses:=1; litres:=candidate.area; reserved:=reserved+unit; END IF;$change$);
SELECT pg_temp.kq_irrigation_patch('public.kq_warehouse_care_quote(uuid,jsonb,text,jsonb,timestamptz,text)',
 $anchor$'plan',p_plan,'travel',total_travel$anchor$,
 $change$'plan',p_plan,'travel',total_travel,'product',coalesce(p_product,'WAREHOUSE-NUTRITION-BASE')$change$);
SELECT pg_temp.kq_irrigation_patch('public.kq_warehouse_manual_care_orders(uuid,jsonb)',
 $anchor$rules jsonb:=public.kq_warehouse_care_rules();$anchor$,
 $change$rules jsonb:=public.kq_warehouse_care_rules(); product text:=p_command->>'productCode';$change$);
DO $migration$
DECLARE body text:=replace(pg_get_functiondef('public.kq_warehouse_manual_care_orders(uuid,jsonb)'::regprocedure),chr(13),'');
 anchor text:=$anchor$public.kq_warehouse_care_quote(p_user_id,plan,p_command->>'kind',p_command->'zoneIds',at)$anchor$;
BEGIN
 IF length(body)-length(replace(body,anchor,''))<>2*length(anchor) THEN RAISE EXCEPTION 'irrigation_manual_quote_anchor'; END IF;
 EXECUTE replace(body,anchor,$change$public.kq_warehouse_care_quote(p_user_id,plan,p_command->>'kind',p_command->'zoneIds',at,product)$change$);
END $migration$;
SELECT pg_temp.kq_irrigation_patch('public.kq_warehouse_manual_care_orders(uuid,jsonb)',
 $anchor$position,queued_at,care_status,input_units)$anchor$,
 $change$position,queued_at,care_status,input_units,nutrition_product)$change$);
SELECT pg_temp.kq_irrigation_patch('public.kq_warehouse_manual_care_orders(uuid,jsonb)',
 $anchor$(entry->>'units')::int8multirange);$anchor$,
 $change$(entry->>'units')::int8multirange,coalesce(product,'WAREHOUSE-NUTRITION-BASE'));$change$);

CREATE OR REPLACE FUNCTION public.kq_warehouse_care_failure(p_user uuid,p_plan jsonb,p_work public.kq_warehouse_cleaning_work,p_at timestamptz) RETURNS text
LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE need record; issue text;
BEGIN
 SELECT * INTO need FROM public.kq_warehouse_care_needs(p_user,p_at) n WHERE n.run_id=p_work.run_id AND n.zone_id=p_work.zone_id;
 IF NOT FOUND THEN RETURN 'Culture terminée ou remplacée'; END IF;
 IF NOT public.kq_warehouse_zone_work_access(p_plan,p_work.zone_id) THEN RETURN 'Passage bloqué. Vérifie le plan enregistré.'; END IF;
 IF p_work.step='water' THEN
  IF need.water>least(need.target,p_work.water_target)-(public.kq_warehouse_care_rules()->>'watchGap')::int
   THEN RETURN 'Hydratation proche de la consigne'; END IF;
 ELSE
  issue:=public.kq_irrigation_nutrition_reason(p_work.run_id,p_at,need.water);
  IF issue IS NOT NULL THEN RETURN issue; END IF;
  IF isempty(p_work.input_units) THEN
   IF NOT EXISTS(SELECT FROM public.kq_warehouse_run_inputs i WHERE i.run_id=p_work.run_id AND i.code=p_work.nutrition_product
     AND i.reserved>0 AND NOT isempty(i.held_units)) THEN RETURN 'Dose réservée devenue indisponible'; END IF;
  ELSIF NOT EXISTS(SELECT FROM public.kq_warehouse_input_stock s WHERE s.user_id=p_user
   AND s.code=p_work.nutrition_product AND s.remaining_units @> p_work.input_units)
   THEN RETURN 'Dose réservée devenue indisponible'; END IF;
 END IF;
 RETURN NULL;
END $$;

CREATE OR REPLACE FUNCTION public.kq_warehouse_care_complete_input(p_user uuid,p_work public.kq_warehouse_cleaning_work) RETURNS void
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE units int8multirange:=p_work.input_units; need record;
BEGIN
 IF isempty(units) THEN
  SELECT public.kq_supply_first(held_units,1) INTO units FROM public.kq_warehouse_run_inputs
  WHERE run_id=p_work.run_id AND code=p_work.nutrition_product AND reserved>0;
  IF coalesce(public.kq_supply_count(units),0)<>1 THEN RAISE EXCEPTION 'kq_preparation_reserved'; END IF;
  UPDATE public.kq_warehouse_run_inputs SET reserved=reserved-1,held_units=held_units-units
   WHERE run_id=p_work.run_id AND code=p_work.nutrition_product;
 END IF;
 UPDATE public.kq_warehouse_input_stock SET quantity=quantity-1,remaining_units=remaining_units-units
 WHERE user_id=p_user AND code=p_work.nutrition_product AND quantity>=1 AND remaining_units @> units;
 IF NOT FOUND THEN RAISE EXCEPTION 'kq_preparation_stock'; END IF;
 UPDATE public.kq_runs SET warehouse_nutrition_at=p_work.ends_at,warehouse_nutrition_product=p_work.nutrition_product
 WHERE id=p_work.run_id AND user_id=p_user AND status='active';
 IF NOT FOUND THEN RAISE EXCEPTION 'kq_preparation_run'; END IF;
 SELECT * INTO need FROM public.kq_warehouse_care_needs(p_user,p_work.ends_at) n WHERE n.run_id=p_work.run_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'kq_preparation_run'; END IF;
 PERFORM public.kq_warehouse_care_apply_water(p_work.run_id,p_work.ends_at,need.water,need.target,need.area,need.area);
END $$;

CREATE FUNCTION public.kq_irrigation_manual_history() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF OLD.care_status IS DISTINCT FROM NEW.care_status AND NEW.care_status IN ('completed','blocked','cancelled') THEN
  PERFORM public.kq_irrigation_history(NEW.user_id,
   CASE WHEN NEW.care_status='completed' THEN NEW.ends_at ELSE clock_timestamp() END,
   NULL,NEW.zone_id,CASE WHEN NEW.care_status='completed' THEN 'distributed' ELSE 'blocked' END,
   CASE WHEN NEW.care_status='completed' THEN
    coalesce((SELECT (state#>>'{warehouse,activeAreaM2}')::int FROM public.kq_runs WHERE id=NEW.run_id),1) ELSE 0 END,
   CASE WHEN NEW.step='nutrition' AND NEW.care_status='completed' THEN 1 ELSE 0 END,
   CASE WHEN NEW.care_status='cancelled' THEN 'Tâche annulée avant préparation.' ELSE NEW.reason END);
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_irrigation_manual_history AFTER UPDATE OF care_status ON public.kq_warehouse_cleaning_work
 FOR EACH ROW EXECUTE FUNCTION public.kq_irrigation_manual_history();

REVOKE ALL ON FUNCTION public.kq_warehouse_care_quote(uuid,jsonb,text,jsonb,timestamptz,text),
 public.kq_irrigation_nutrition_recent(uuid,timestamptz),public.kq_irrigation_nutrition_reason(uuid,timestamptz,int),public.kq_irrigation_manual_history()
 FROM PUBLIC,anon,authenticated,service_role;

COMMIT;
