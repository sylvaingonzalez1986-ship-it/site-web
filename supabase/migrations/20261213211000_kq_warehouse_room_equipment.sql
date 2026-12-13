BEGIN;

-- Depends on the catalog functions from the pinned production migrations.
CREATE FUNCTION public.kq_warehouse_room_equipment_service(plan jsonb) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE
 cols int := coalesce((plan#>>'{floor,columns}')::int,40);
 rows int := coalesce((plan#>>'{floor,rows}')::int,25);
 fixtures jsonb := coalesce(plan->'roomEquipment','[]');
 partitions jsonb := coalesce(plan->'partitions','[]');
 other jsonb := coalesce(plan->'stationPlacements','[]')||coalesce(plan->'handlingPlacements','[]')||coalesce(plan->'airPlacements','[]');
 rooms jsonb := plan->'zones'||CASE WHEN plan->>'postHarvestLayout'='1' THEN '[]'::jsonb ELSE coalesce(plan->'serviceZones','[]') END;
 used_climate int[] := '{}'; used_control int[] := '{}';
 ids text[] := '{}'; occupied int[] := '{}';
 current_item record; c record; z jsonb; result jsonb;
 px int; py int; n int; radius int; fam text; fld text; cap int; item_id text;
BEGIN
 IF cols NOT BETWEEN 1 AND 40 OR rows NOT BETWEEN 1 AND 25 OR jsonb_typeof(fixtures) <> 'array' OR jsonb_array_length(fixtures)>cols*rows
 THEN RAISE EXCEPTION 'warehouse_room_equipment_invalid'; END IF;
 SELECT coalesce(jsonb_object_agg(zone->>'id',jsonb_build_object('areaM2',(zone->>'width')::int*(zone->>'height')::int,
   'climateM2',0,'controlM2',0,'yieldCellPoints',0,'qualityCellPoints',0,'cycleCostCents',0)),'{}') INTO result
 FROM jsonb_array_elements(plan->'zones') zone;
 FOR current_item IN
  SELECT f AS placement,public.kq_warehouse_option(f->>'code') AS settings
  FROM jsonb_array_elements(fixtures) f
  ORDER BY (public.kq_warehouse_zone_unit(f->>'code')->>'capacityM2')::int DESC NULLS LAST,
   (f->>'y')::numeric,(f->>'x')::numeric,(f->>'id') COLLATE "C"
 LOOP
  z := current_item.placement; item_id := z->>'id'; fam := current_item.settings->>'family';
  cap := (current_item.settings->>'capacityM2')::int;
  IF fam IS NULL OR fam NOT IN ('climate','control') OR cap IS NULL OR length(btrim(coalesce(item_id,''))) NOT BETWEEN 1 AND 80
    OR jsonb_typeof(z->'id') IS DISTINCT FROM 'string' OR jsonb_typeof(z->'x') IS DISTINCT FROM 'number'
    OR jsonb_typeof(z->'y') IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'warehouse_room_equipment_invalid'; END IF;
  px := (z->>'x')::int; py := (z->>'y')::int; n := py*cols+px;
  IF (z->>'x')::numeric<>px OR (z->>'y')::numeric<>py OR px NOT BETWEEN 0 AND cols-1 OR py NOT BETWEEN 0 AND rows-1
    OR item_id=ANY(ids) OR n=ANY(occupied)
    OR EXISTS(SELECT FROM jsonb_array_elements(rooms) a WHERE a->>'id'=item_id OR
     px BETWEEN (a->>'x')::int AND (a->>'x')::int+(a->>'width')::int-1 AND py BETWEEN (a->>'y')::int AND (a->>'y')::int+(a->>'height')::int-1)
    OR EXISTS(SELECT FROM jsonb_array_elements(coalesce(plan->'serviceZones','[]')) a WHERE a->>'id'=item_id)
    OR EXISTS(SELECT FROM jsonb_array_elements(other) a WHERE a->>'id'=item_id OR NOT(a ? 'mount') AND (a->>'x')::int=px AND (a->>'y')::int=py)
    OR EXISTS(SELECT FROM jsonb_array_elements(partitions) w WHERE w->>'id'=item_id OR CASE w->>'axis'
     WHEN 'x' THEN py=(w->>'y')::int AND px BETWEEN (w->>'x')::int AND (w->>'x')::int+(w->>'length')::int-1
     ELSE px=(w->>'x')::int AND py BETWEEN (w->>'y')::int AND (w->>'y')::int+(w->>'length')::int-1 END)
   THEN RAISE EXCEPTION 'warehouse_room_equipment_invalid'; END IF;
  ids:=array_append(ids,item_id); occupied:=array_append(occupied,n);
  radius:=ceil(sqrt(cap::double precision/pi()))::int;
  fld:=fam||'M2';
  FOR c IN
   SELECT zone->>'id' AS zid,y*cols+x AS cell
   FROM jsonb_array_elements(plan->'zones') zone
   CROSS JOIN LATERAL generate_series((zone->>'x')::int,(zone->>'x')::int+(zone->>'width')::int-1) x
   CROSS JOIN LATERAL generate_series((zone->>'y')::int,(zone->>'y')::int+(zone->>'height')::int-1) y
   WHERE (x-px)*(x-px)+(y-py)*(y-py)<=radius*radius
     AND NOT(y*cols+x=ANY(CASE fam WHEN 'climate' THEN used_climate ELSE used_control END))
     AND NOT EXISTS(SELECT FROM jsonb_array_elements_text(coalesce(zone->'optionCodes','[]')) a WHERE a LIKE ('SIM-'||upper(fam)||'-%'))
     AND NOT EXISTS(
       SELECT FROM jsonb_array_elements(partitions) w
       CROSS JOIN LATERAL (SELECT w->>'axis'='x' horizontal,(w->>'x')::int wx,(w->>'y')::int wy,(w->>'length')::int len) v
       WHERE CASE WHEN horizontal AND y=py THEN py=wy AND least(x,px)+0.5<=wx+len AND greatest(x,px)+0.5>=wx
       WHEN NOT horizontal AND x=px THEN px=wx AND least(y,py)+0.5<=wy+len AND greatest(y,py)+0.5>=wy
       WHEN horizontal THEN wy BETWEEN least(y,py) AND greatest(y,py) AND px+0.5+(x-px)*(wy-py)::numeric/nullif(y-py,0) BETWEEN wx AND wx+len
       ELSE wx BETWEEN least(x,px) AND greatest(x,px) AND py+0.5+(y-py)*(wx-px)::numeric/nullif(x-px,0) BETWEEN wy AND wy+len END
     )
   ORDER BY (x-px)*(x-px)+(y-py)*(y-py), y,x LIMIT cap
  LOOP
   IF fam='climate' THEN used_climate:=array_append(used_climate,c.cell);
   ELSE used_control:=array_append(used_control,c.cell); END IF;
   z:=result->c.zid;
   result:=jsonb_set(result,ARRAY[c.zid],z||jsonb_build_object(
    fld,(z->>fld)::int+1,
    'yieldCellPoints',(z->>'yieldCellPoints')::int+(current_item.settings->>'yieldBonusPercent')::int,
    'qualityCellPoints',(z->>'qualityCellPoints')::int+(current_item.settings->>'qualityBonus')::int,
    'cycleCostCents',(z->>'cycleCostCents')::int+(current_item.settings->>'consumablesCentsPerM2')::int));
  END LOOP;
 END LOOP;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.kq_warehouse_room_equipment_service(jsonb) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.kq_warehouse_room_check_assets(p_state jsonb,p_assets jsonb) RETURNS void
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
BEGIN
 IF NOT(p_state ? 'roomEquipment') THEN RETURN; END IF;
 IF EXISTS (
  SELECT FROM jsonb_array_elements(p_state->'roomEquipment') item
  WHERE jsonb_typeof(item->'assetId') IS DISTINCT FROM 'string' OR NOT EXISTS (
   SELECT FROM jsonb_array_elements(p_assets) a WHERE a->>'id'=item->>'assetId' AND a->>'code'=item->>'code'
    AND a->>'kind'='option' AND a->'zoneId'='null'::jsonb
  )
 ) OR EXISTS (
  SELECT FROM jsonb_array_elements(p_state->'roomEquipment') item
  JOIN LATERAL (SELECT a->>'quantity' AS quantity FROM jsonb_array_elements(p_assets) a WHERE a->>'id'=item->>'assetId') asset ON true
  GROUP BY item->>'assetId',asset.quantity HAVING count(*)>(asset.quantity)::int
 ) THEN RAISE EXCEPTION 'warehouse_room_equipment_asset_invalid'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.kq_warehouse_room_check_assets(jsonb,jsonb) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.kq_warehouse_room_equipment_required(p_state jsonb,p_code text) RETURNS integer
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT (SELECT count(*) FROM jsonb_array_elements(coalesce(p_state->'roomEquipment','[]')) a WHERE a->>'code'=p_code)::int
   + coalesce((SELECT sum(public.kq_warehouse_option_quantity((z->>'width')::int*(z->>'height')::int,public.kq_warehouse_option(p_code)))
    FROM jsonb_array_elements(p_state->'zones') z WHERE z->'optionCodes' ? p_code),0)::int;
$$;

-- Run validation narrows zones to one after proving sourceState equals the
-- saved plan. Consume the full-plan allocation, never reassign other bacs' shares.
CREATE FUNCTION public.kq_warehouse_check_room_equipment() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT (NEW.state ? 'roomEquipment') THEN
  IF NEW.state ? 'roomEquipmentService' OR (TG_OP='UPDATE' AND OLD.state ? 'roomEquipment')
  THEN RAISE EXCEPTION 'warehouse_room_equipment_invalid'; END IF;
  RETURN NEW;
 END IF;
 IF TG_OP='UPDATE' AND EXISTS(
  SELECT FROM jsonb_array_elements(NEW.state->'zones') z
  CROSS JOIN LATERAL jsonb_array_elements_text(coalesce(z->'optionCodes','[]')) a(code)
  WHERE public.kq_warehouse_zone_unit(a.code) IS NOT NULL AND NOT EXISTS (
   SELECT FROM jsonb_array_elements(OLD.state->'zones') b
   WHERE b->>'id'=z->>'id' AND b->'optionCodes' ? a.code
    AND (b->>'width')::int*(b->>'height')::int >= (z->>'width')::int*(z->>'height')::int))
 THEN RAISE EXCEPTION 'warehouse_room_equipment_invalid'; END IF;
 -- Return the canonical cache after removals and any layout updates. The
 -- proposal's client cache is never a source of funds, eligibility or pricing.
 NEW.state:=jsonb_set(NEW.state,'{roomEquipmentService}',public.kq_warehouse_room_equipment_service(NEW.state));
 RETURN NEW;
END $$;

CREATE TRIGGER kq_warehouse_check_room_equipment BEFORE INSERT OR UPDATE OF state ON public.kq_warehouse_layouts
 FOR EACH ROW EXECUTE FUNCTION public.kq_warehouse_check_room_equipment();

CREATE FUNCTION pg_temp.kq_room_patch(target regprocedure, old_text text, new_text text)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE body text := replace(pg_get_functiondef(target),chr(13),'');
BEGIN
 IF length(body) - length(replace(body,old_text,'')) <> length(old_text) THEN
  RAISE EXCEPTION 'warehouse room equipment migration drift in %', target;
 END IF;
 EXECUTE replace(body,old_text,new_text);
END $$;

SELECT pg_temp.kq_room_patch('public.kq_warehouse_option_purchase(text,numeric,numeric,jsonb)',
 'IF p_next>required THEN', $replace$IF p_state ? 'roomEquipment' THEN
  required:=public.kq_warehouse_room_equipment_required(p_state,p_code);
 END IF;
 IF p_next>required THEN$replace$);

SELECT pg_temp.kq_room_patch('public.kq_warehouse_funded_options(jsonb,boolean)',
 'FOR code, item IN SELECT key,value FROM jsonb_each(demand) LOOP', $replace$IF whole_units AND p_state ? 'roomEquipment' THEN
  FOR code IN SELECT DISTINCT a->>'code' FROM jsonb_array_elements(p_state->'roomEquipment') a LOOP
   IF public.kq_warehouse_zone_unit(code) IS NULL THEN RAISE EXCEPTION 'warehouse_room_equipment_invalid'; END IF;
   IF NOT jsonb_path_exists(inventory,'$[*] ? (@.code == $code && @.quantity >= $needed)',
    jsonb_build_object('code',code,'needed',public.kq_warehouse_room_equipment_required(p_state,code)))
   THEN RAISE EXCEPTION 'warehouse_options_missing'; END IF;
  END LOOP;
 END IF;
 FOR code, item IN SELECT key,value FROM jsonb_each(demand) LOOP$replace$);

SELECT pg_temp.kq_room_patch('public.kq_warehouse_options_projection(jsonb)',
 'station_cents BIGINT:=0;', 'station_cents BIGINT:=0; room_metrics JSONB;');
SELECT pg_temp.kq_room_patch('public.kq_warehouse_options_projection(jsonb)',
 'FOR code IN SELECT jsonb_array_elements_text(COALESCE(zone->''optionCodes'',''[]''::JSONB)) LOOP', $replace$room_metrics:=p_state->'roomEquipmentService'->(zone->>'id');
  yield_bonus:=yield_bonus+coalesce((room_metrics->>'yieldCellPoints')::numeric,0)/area;
  module_quality:=module_quality+coalesce((room_metrics->>'qualityCellPoints')::numeric,0)/area;
  station_cents:=station_cents+coalesce((room_metrics->>'cycleCostCents')::bigint,0);
  FOR code IN SELECT jsonb_array_elements_text(COALESCE(zone->'optionCodes','[]'::JSONB)) LOOP$replace$);

SELECT pg_temp.kq_room_patch('public.kq_warehouse_validate_assets(jsonb,jsonb)',
 ' -- Every culture item is represented exactly once, including equipment kept',
 $replace$ PERFORM public.kq_warehouse_room_check_assets(p_state,p_assets);
 -- Every culture item is represented exactly once, including equipment kept$replace$);

SELECT pg_temp.kq_room_patch('public.kq_tco_position_free(jsonb,integer,integer)',
 $old$coalesce(p_plan->'handlingPlacements','[]'::jsonb)$old$,
 $new$coalesce(p_plan->'handlingPlacements','[]'::jsonb)||coalesce(p_plan->'roomEquipment','[]'::jsonb)$new$);

SELECT pg_temp.kq_room_patch('public.kq_staff_production_layout_guard()',
 'IF before_zone IS DISTINCT FROM after_zone', $replace$IF
   ((OLD.state ? 'roomEquipment' OR NEW.state ? 'roomEquipment') AND
     public.kq_warehouse_room_equipment_service(OLD.state)->zone_id IS DISTINCT FROM public.kq_warehouse_room_equipment_service(NEW.state)->zone_id)
   OR before_zone IS DISTINCT FROM after_zone$replace$);

REVOKE ALL ON FUNCTION public.kq_warehouse_room_equipment_required(jsonb,text),
 public.kq_warehouse_check_room_equipment() FROM PUBLIC,anon,authenticated,service_role;

COMMIT;
