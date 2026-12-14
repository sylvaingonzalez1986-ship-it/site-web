BEGIN;
-- Opt-in server preview for independent Climat/Pilotage fixtures. No account is activated
-- by this migration. No historical run, wallet, layout or harvest is rewritten.
CREATE TABLE public.kq_room_life_preview_accounts (
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE
);
ALTER TABLE public.kq_room_life_preview_accounts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.kq_room_life_preview_accounts FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.kq_room_life_now() RETURNS timestamptz
LANGUAGE sql VOLATILE SET search_path='' AS $$ SELECT clock_timestamp() $$;
REVOKE ALL ON FUNCTION public.kq_room_life_now() FROM PUBLIC,anon,authenticated,service_role;

-- Allocation is the same cell-by-cell geometry as 20261213211000, with per-device attribution.
CREATE FUNCTION public.kq_room_life_allocation(plan jsonb) RETURNS jsonb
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
 attribution jsonb := '{}'; current_item record; c record; z jsonb; result jsonb;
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
   IF attribution ? item_id THEN
     attribution:=jsonb_set(attribution,ARRAY[item_id,c.zid],to_jsonb(1+coalesce((attribution#>>ARRAY[item_id,c.zid])::int,0)));
    ELSE
     attribution:=jsonb_set(attribution,ARRAY[item_id],jsonb_build_object(c.zid,1));
    END IF;
    z:=result->c.zid;
   result:=jsonb_set(result,ARRAY[c.zid],z||jsonb_build_object(
    fld,(z->>fld)::int+1,
    'yieldCellPoints',(z->>'yieldCellPoints')::int+(current_item.settings->>'yieldBonusPercent')::int,
    'qualityCellPoints',(z->>'qualityCellPoints')::int+(current_item.settings->>'qualityBonus')::int,
    'cycleCostCents',(z->>'cycleCostCents')::int+(current_item.settings->>'consumablesCentsPerM2')::int));
  END LOOP;
 END LOOP;
 RETURN jsonb_build_object('service',result,'cellsByFixture',attribution);
END $$;

CREATE FUNCTION public.kq_room_life_air_allocation(plan jsonb) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE
 cols int := coalesce((plan#>>'{floor,columns}')::int,40);
 rows int := coalesce((plan#>>'{floor,rows}')::int,25);
 fan jsonb; spec jsonb; z jsonb; wall jsonb; result jsonb := '{}'; attribution jsonb:='{}';
 owners text[]; active boolean[]; served boolean[]; hosts int[] := '{}'; ids text[] := '{}';
 fx int; fy int; x int; y int; pos int; cells int[]; n int; i int; zid text;
 cap int; reach int; quality int; mw int; watts_share int; zinfo jsonb;
BEGIN
 IF cols NOT BETWEEN 1 AND 40 OR rows NOT BETWEEN 1 AND 25 OR
  jsonb_typeof(plan->'airPlacements') IS DISTINCT FROM 'array' OR
  jsonb_array_length(plan->'airPlacements') > cols*rows THEN RAISE EXCEPTION 'warehouse_invalid_request'; END IF;
 owners := array_fill(NULL::text,ARRAY[cols*rows]);
 active := array_fill(false,ARRAY[cols*rows]);
 served := active;
 FOR z IN SELECT value FROM jsonb_array_elements(plan->'zones') LOOP
  zid := z->>'id';
  result := result || jsonb_build_object(zid,jsonb_build_object('coveredAreaM2',0,'qualityPoints',0,'powerMilliWatts',0));
  FOR y IN (z->>'y')::int .. (z->>'y')::int+(z->>'height')::int-1 LOOP
   FOR x IN (z->>'x')::int .. (z->>'x')::int+(z->>'width')::int-1 LOOP
    IF x NOT BETWEEN 0 AND cols-1 OR y NOT BETWEEN 0 AND rows-1 THEN RAISE EXCEPTION 'warehouse_invalid_request'; END IF;
    pos := 1+y*cols+x; owners[pos] := zid; active[pos] := (z->>'active')::boolean;
   END LOOP;
  END LOOP;
 END LOOP;
 FOR fan IN SELECT value FROM jsonb_array_elements(plan->'airPlacements')
  ORDER BY public.kq_warehouse_device_quality(value->>'code') DESC,(value->>'y')::int,(value->>'x')::int LOOP
  spec := public.kq_warehouse_device(fan->>'code');
  fx := (fan->>'x')::int; fy := (fan->>'y')::int; pos := 1+fy*cols+fx;
  IF spec->>'kind' IS DISTINCT FROM 'air' OR jsonb_typeof(fan->'x') IS DISTINCT FROM 'number'
   OR jsonb_typeof(fan->'y') IS DISTINCT FROM 'number' OR fx NOT BETWEEN 0 AND cols-1 OR fy NOT BETWEEN 0 AND rows-1
   OR jsonb_typeof(fan->'id') IS DISTINCT FROM 'string' OR length(trim(fan->>'id')) NOT BETWEEN 1 AND 80
   OR fan->>'id'=ANY(ids) OR pos=ANY(hosts) THEN RAISE EXCEPTION 'warehouse_invalid_request'; END IF;
  ids := array_append(ids,fan->>'id'); hosts := array_append(hosts,pos);
  FOR wall IN SELECT value FROM jsonb_array_elements(coalesce(plan->'partitions','[]'::jsonb)) LOOP
   IF (CASE wall->>'axis' WHEN 'x' THEN fy=(wall->>'y')::int AND fx BETWEEN (wall->>'x')::int AND (wall->>'x')::int+(wall->>'length')::int-1
    ELSE fx=(wall->>'x')::int AND fy BETWEEN (wall->>'y')::int AND (wall->>'y')::int+(wall->>'length')::int-1 END)
   THEN RAISE EXCEPTION 'warehouse_invalid_request'; END IF;
  END LOOP;
  cap := (spec#>>'{gameCapacity,value}')::int; reach := ceil(sqrt(cap)); mw := (spec->>'watts')::int*1000;
  quality := public.kq_warehouse_device_quality(fan->>'code');
  SELECT array_agg(cell ORDER BY live DESC, dist, cell), count(*) FILTER(WHERE live)
   INTO cells,n FROM (
    SELECT cell, active[cell] live, abs(cx-fx)+abs(cy-fy) dist
    FROM generate_series(1,cols*rows) cell CROSS JOIN LATERAL (SELECT (cell-1)%cols cx,(cell-1)/cols cy) xy
    WHERE owners[cell] IS NOT NULL AND NOT served[cell] AND abs(cx-fx)+abs(cy-fy)<=reach
    AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(plan->'partitions','[]'::jsonb)) w
     CROSS JOIN LATERAL (SELECT w->>'axis'='x' horizontal,(w->>'x')::int wx,(w->>'y')::int wy,(w->>'length')::int len) v
     WHERE CASE WHEN horizontal AND cy=fy THEN fy=wy AND least(cx,fx)+0.5<=wx+len AND greatest(cx,fx)+0.5>=wx
      WHEN NOT horizontal AND cx=fx THEN fx=wx AND least(cy,fy)+0.5<=wy+len AND greatest(cy,fy)+0.5>=wy
      WHEN horizontal THEN wy BETWEEN least(cy,fy) AND greatest(cy,fy) AND
      fx+0.5+(cx-fx)*(wy-fy)::numeric/nullif(cy-fy,0) BETWEEN wx AND wx+len
      ELSE wx BETWEEN least(cx,fx) AND greatest(cx,fx) AND
      fy+0.5+(cy-fy)*(wx-fx)::numeric/nullif(cx-fx,0) BETWEEN wy AND wy+len END)
    ORDER BY live DESC, dist, cell LIMIT cap
   ) nearest;
  FOR i IN 1 .. coalesce(cardinality(cells),0) LOOP
   pos := cells[i]; served[pos] := true; zid := owners[pos]; zinfo := result->zid;
   IF attribution ? (fan->>'id') THEN
    attribution:=jsonb_set(attribution,ARRAY[fan->>'id',zid],to_jsonb(1+coalesce((attribution#>>ARRAY[fan->>'id',zid])::int,0)));
   ELSE attribution:=attribution||jsonb_build_object(fan->>'id',jsonb_build_object(zid,1)); END IF;
   watts_share := CASE WHEN active[pos] THEN mw/n + CASE WHEN i<=mw%n THEN 1 ELSE 0 END ELSE 0 END;
   result := jsonb_set(result,ARRAY[zid],jsonb_build_object('coveredAreaM2',(zinfo->>'coveredAreaM2')::int+1,
    'qualityPoints',(zinfo->>'qualityPoints')::int+quality,'powerMilliWatts',(zinfo->>'powerMilliWatts')::int+watts_share));
  END LOOP;
 END LOOP;
 RETURN jsonb_build_object('service',result,'cellsByFixture',attribution);
END $$;
CREATE FUNCTION public.kq_room_life_devices(plan jsonb) RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT coalesce(plan->'roomEquipment','[]')||coalesce(plan->'airPlacements','[]');
$$;
CREATE FUNCTION public.kq_room_life_all_services(plan jsonb) RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 WITH c AS (SELECT public.kq_room_life_allocation(plan) room,
   CASE WHEN plan ? 'airPlacements' THEN public.kq_room_life_air_allocation(plan) ELSE '{}'::jsonb END air)
 SELECT jsonb_build_object('cellsByFixture',room->'cellsByFixture'||coalesce(air->'cellsByFixture','{}'),
   'service',(SELECT coalesce(jsonb_object_agg(zone,metrics||CASE WHEN air->'service' ? zone THEN jsonb_build_object(
      'airCoveredAreaM2',air#>ARRAY['service',zone,'coveredAreaM2'],
      'airQualityPoints',air#>ARRAY['service',zone,'qualityPoints'],
      'airPowerMilliWatts',air#>ARRAY['service',zone,'powerMilliWatts']) ELSE '{}'::jsonb END),'{}')
     FROM jsonb_each(room->'service') AS item(zone,metrics))) FROM c;
$$;
REVOKE ALL ON FUNCTION public.kq_room_life_air_allocation(jsonb),public.kq_room_life_all_services(jsonb),
 public.kq_room_life_devices(jsonb) FROM PUBLIC,anon,authenticated,service_role;

CREATE TABLE public.kq_room_life (
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, asset_id text NOT NULL, code text NOT NULL,
 usable_seconds integer NOT NULL CHECK(usable_seconds > 0),
 enrolled_at timestamptz NOT NULL, repaired_at timestamptz,
 used_ranges tstzmultirange NOT NULL DEFAULT '{}'::tstzmultirange,
 revision integer NOT NULL DEFAULT 0,
 PRIMARY KEY(user_id,asset_id)
);
CREATE TABLE public.kq_room_life_events (
 user_id uuid NOT NULL, asset_id text NOT NULL, event_id uuid NOT NULL,
 used_range tstzrange NOT NULL CHECK(NOT isempty(used_range)),
 PRIMARY KEY(user_id,asset_id,event_id),
 FOREIGN KEY(user_id,asset_id) REFERENCES public.kq_room_life(user_id,asset_id) ON DELETE CASCADE
);
ALTER TABLE public.kq_room_life ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kq_room_life_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.kq_room_life,public.kq_room_life_events FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.kq_room_life_asset(who uuid, wanted text) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT a FROM public.kq_warehouse_layouts w
 CROSS JOIN LATERAL jsonb_array_elements(coalesce(w.culture_assets,'[]'::jsonb)) a
 WHERE w.user_id=who AND a->>'id'=wanted AND a->'zoneId'='null'::jsonb AND a->'quantity'='1'::jsonb
  AND (a->>'kind'='option' AND public.kq_warehouse_zone_unit(a->>'code') IS NOT NULL
    OR a->>'kind'='device' AND public.kq_warehouse_device(a->>'code')->>'kind'='air')
  AND (SELECT count(*) FROM jsonb_array_elements(public.kq_room_life_devices(w.state)) f
       WHERE f->>'assetId'=wanted AND f->>'code'=a->>'code')=1
$$;

CREATE FUNCTION public.kq_room_life_view(who uuid, wanted text) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_build_object('assetId',asset_id,'revision',revision,'usedSeconds',least(usable_seconds,used),
  'remainingSeconds',greatest(0,usable_seconds-used),'operational',used<usable_seconds,'usableSeconds',usable_seconds,
  'repairedAt',repaired_at)
 FROM public.kq_room_life
 CROSS JOIN LATERAL (SELECT floor(coalesce(sum(public.kq_game_elapsed_seconds(lower(t),upper(t),public.rpc_kq_game_clock_cutover())),0))::bigint AS used FROM unnest(used_ranges) t) totals
 WHERE user_id=who AND asset_id=wanted;
$$;

CREATE FUNCTION public.kq_room_life_use(who uuid, wanted text, event uuid, begins timestamptz, ends timestamptz) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE life public.kq_room_life%ROWTYPE; event_range tstzrange; prior tstzrange;
 effective tstzrange; merged tstzmultirange; cutoff timestamptz;
BEGIN
 IF event IS NULL OR begins IS NULL OR ends IS NULL OR NOT isfinite(begins) OR NOT isfinite(ends) OR ends<=begins
 THEN RAISE EXCEPTION 'room_life_interval_invalid'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||who::text,0));
 SELECT * INTO life FROM public.kq_room_life WHERE user_id=who AND asset_id=wanted FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'room_life_unknown'; END IF;
 event_range:=tstzrange(begins,ends,'[)');
 SELECT used_range INTO prior FROM public.kq_room_life_events WHERE user_id=who AND asset_id=wanted AND event_id=event;
 IF FOUND THEN
  IF prior IS DISTINCT FROM event_range THEN RAISE EXCEPTION 'room_life_event_mismatch'; END IF;
  RETURN public.kq_room_life_view(who,wanted);
 END IF;
 -- This lab tracks only units actually enrolled. The game adapter still must identify
 -- and close the real service intervals before storing or moving a fixture.
 INSERT INTO public.kq_room_life_events VALUES(who,wanted,event,event_range);
 cutoff:=greatest(life.enrolled_at,life.repaired_at);
 IF ends<=cutoff THEN RETURN public.kq_room_life_view(who,wanted); END IF;
 effective:=tstzrange(greatest(begins,cutoff),ends,'[)');
 merged:=life.used_ranges+tstzmultirange(effective);
 IF merged IS DISTINCT FROM life.used_ranges THEN
  UPDATE public.kq_room_life SET used_ranges=merged,revision=revision+1 WHERE user_id=who AND asset_id=wanted;
 END IF;
 RETURN public.kq_room_life_view(who,wanted);
END $$;

CREATE FUNCTION public.kq_room_life_reset(who uuid,wanted text,game_at timestamptz) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE life public.kq_room_life%ROWTYPE;
BEGIN
 IF public.kq_room_life_asset(who,wanted) IS NULL THEN RAISE EXCEPTION 'room_life_machine_unavailable'; END IF;
 SELECT * INTO life FROM public.kq_room_life WHERE user_id=who AND asset_id=wanted FOR UPDATE;
 IF NOT FOUND OR game_at<greatest(life.enrolled_at,life.repaired_at)
   OR EXISTS(SELECT FROM unnest(life.used_ranges) t WHERE upper(t)>game_at)
 THEN RAISE EXCEPTION 'room_life_state_changed'; END IF;
 IF (public.kq_room_life_view(who,wanted)->>'operational')::boolean THEN RAISE EXCEPTION 'room_life_still_operational'; END IF;
 -- Six months = half a 365-day game year, measured in actual operation.
 UPDATE public.kq_room_life SET usable_seconds=182.5*14400,used_ranges='{}',repaired_at=game_at,revision=revision+1
  WHERE user_id=who AND asset_id=wanted;
 RETURN public.kq_room_life_view(who,wanted);
END $$;
REVOKE ALL ON FUNCTION public.kq_room_life_asset(uuid,text),public.kq_room_life_view(uuid,text),
 public.kq_room_life_use(uuid,text,uuid,timestamptz,timestamptz),
 public.kq_room_life_reset(uuid,text,timestamptz) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.kq_room_life_service(who uuid,plan jsonb) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT public.kq_warehouse_room_equipment_service(jsonb_set(plan,ARRAY['roomEquipment'],(
  SELECT coalesce(jsonb_agg(f ORDER BY ord),'[]'::jsonb)
  FROM jsonb_array_elements(coalesce(plan->'roomEquipment','[]'::jsonb)) WITH ORDINALITY AS item(f,ord)
  WHERE coalesce((public.kq_room_life_view(who,f->>'assetId')->>'operational')::boolean,true)
 )))
$$;
REVOKE ALL ON FUNCTION public.kq_room_life_service(uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.kq_room_life_close_segment(who uuid, event uuid, snapshot jsonb, active_zones text[], begins timestamptz, ends timestamptz)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE item jsonb; cell_map jsonb; results jsonb:='{}';
BEGIN
 IF event IS NULL OR begins IS NULL OR ends IS NULL OR NOT isfinite(begins) OR NOT isfinite(ends) OR ends<=begins
 THEN RAISE EXCEPTION 'room_life_interval_invalid'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||who::text,0));
 -- Exact replay before recalculating capability: another transition may have
 -- broken or repaired one of the machines since this event was committed.
 INSERT INTO public.kq_room_life_segments(user_id,event_id,descriptor)
 VALUES (who,event,jsonb_build_array(snapshot,to_jsonb(active_zones),begins,ends)) ON CONFLICT DO NOTHING;
 IF NOT FOUND THEN
   SELECT receipt INTO results FROM public.kq_room_life_segments
    WHERE user_id=who AND event_id=event AND descriptor=jsonb_build_array(snapshot,to_jsonb(active_zones),begins,ends);
   IF NOT FOUND THEN RAISE EXCEPTION 'room_life_event_mismatch'; END IF;
   RETURN results;
 END IF;
 cell_map:=public.kq_room_life_all_services(snapshot)->'cellsByFixture';
 FOR item IN SELECT f FROM jsonb_array_elements(public.kq_room_life_devices(snapshot)) f
  WHERE f ? 'assetId' AND cell_map->(f->>'id') ?| active_zones
  AND EXISTS(SELECT FROM public.kq_room_life l WHERE l.user_id=who AND l.asset_id=f->>'assetId')
 LOOP
   -- Segment capture excludes machines already broken (geometry still remains
   -- in the saved plan). Refuse a missing or mismatched enrollment rather than
   -- crediting a different or shared reserve unit.
   IF NOT EXISTS (SELECT FROM public.kq_room_life l WHERE l.user_id=who AND l.asset_id=item->>'assetId' AND l.code=item->>'code')
   THEN RAISE EXCEPTION 'room_life_unknown'; END IF;
   results:=results||jsonb_build_object(item->>'assetId',
       public.kq_room_life_use(who,item->>'assetId',event,begins,ends));
 END LOOP;
 UPDATE public.kq_room_life_segments SET receipt=results WHERE user_id=who AND event_id=event;
 RETURN results;
END $$;
CREATE TABLE public.kq_room_life_segments (
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, event_id uuid NOT NULL, descriptor jsonb NOT NULL,
 receipt jsonb, PRIMARY KEY(user_id,event_id)
);
ALTER TABLE public.kq_room_life_segments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.kq_room_life_segments FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.kq_room_life_close_segment(uuid,uuid,jsonb,text[],timestamptz,timestamptz),
 public.kq_room_life_allocation(jsonb) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.kq_room_life_enroll(who uuid,wanted text,installed_at timestamptz,requested_days int DEFAULT 730)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE owned jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||who::text,0));
 owned:=public.kq_room_life_asset(who,wanted);
 IF owned IS NULL OR installed_at IS NULL OR NOT isfinite(installed_at)
 THEN RAISE EXCEPTION 'room_life_machine_unavailable'; END IF;
 INSERT INTO public.kq_room_life(user_id,asset_id,code,usable_seconds,enrolled_at)
 VALUES(who,wanted,owned->>'code',greatest(730,least(10000,coalesce(requested_days,730)))*14400,installed_at)
 ON CONFLICT (user_id,asset_id) DO NOTHING;
 RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.kq_room_life_enroll(uuid,text,timestamptz,integer) FROM PUBLIC,anon,authenticated,service_role;

CREATE TABLE public.kq_room_life_cursor (
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE, since timestamptz NOT NULL, plan jsonb NOT NULL, zones text[] NOT NULL
);
ALTER TABLE public.kq_room_life_cursor ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.kq_room_life_cursor FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.kq_room_life_game_edge(who uuid,tick timestamptz) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE prior public.kq_room_life_cursor%ROWTYPE; layout jsonb; running text[]; f jsonb;
BEGIN
 IF NOT EXISTS(SELECT FROM public.kq_room_life_preview_accounts WHERE user_id=who) THEN RETURN; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||who::text,0));
 tick:=coalesce(tick,public.kq_room_life_now());
 SELECT * INTO prior FROM public.kq_room_life_cursor WHERE user_id=who;
 IF FOUND THEN
   IF tick<prior.since THEN RAISE EXCEPTION 'room_life_transition_out_of_order'; END IF;
   IF tick>prior.since AND cardinality(prior.zones)>0 THEN
     PERFORM public.kq_room_life_settle(who,prior,tick);
   END IF;
 END IF;
 SELECT state INTO layout FROM public.kq_warehouse_layouts WHERE user_id=who;
 SELECT coalesce(array_agg(DISTINCT warehouse_zone_id ORDER BY warehouse_zone_id),'{}') INTO running
 FROM public.kq_runs WHERE user_id=who AND status='active' AND warehouse_zone_id IS NOT NULL
 AND state->'powerOutage' IS DISTINCT FROM 'true'::jsonb AND coalesce(state->>'stageIndex','0') IN ('0','1','2','3','4');
 -- Keep the complete plan so a standby unit can take over at a failure edge.
 layout:=coalesce(layout,'{"zones":[]}');
 FOR f IN SELECT value FROM jsonb_array_elements(public.kq_room_life_devices(layout)) LOOP
   -- Keep historical condition intact. Do not initialize a shared or worn legacy unit as new.
   IF public.kq_room_life_asset(who,f->>'assetId')->>'wearPercent'='0' THEN
     PERFORM public.kq_room_life_enroll(who,f->>'assetId',tick);
   END IF;
 END LOOP;
 INSERT INTO public.kq_room_life_cursor VALUES(who,tick,layout,running)
 ON CONFLICT (user_id) DO UPDATE SET since=excluded.since,plan=excluded.plan,zones=excluded.zones;
END $$;

-- Growth observations have their own anchor and frozen delivery record;
-- activating this preview halfway through a crop never invents history.
CREATE TABLE public.kq_room_life_crop_service (
 run_id uuid PRIMARY KEY REFERENCES public.kq_runs(id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 zone_id text NOT NULL, since timestamptz NOT NULL, delivered jsonb
);
ALTER TABLE public.kq_room_life_crop_service ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.kq_room_life_crop_service FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.kq_room_life_on_run() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE tick timestamptz; crop public.kq_room_life_crop_service%ROWTYPE; summary jsonb;
 was_growing boolean; still_growing boolean; policy timestamptz; duration numeric;
BEGIN
 IF NEW.warehouse_zone_id IS NULL OR NOT EXISTS(
   SELECT FROM public.kq_room_life_preview_accounts WHERE user_id=NEW.user_id
 ) THEN RETURN NEW; END IF;
 still_growing:=NEW.status='active' AND coalesce(NEW.state->>'stageIndex','0') IN ('0','1','2','3','4');
 IF TG_OP='UPDATE' THEN
   was_growing:=OLD.status='active' AND coalesce(OLD.state->>'stageIndex','0') IN ('0','1','2','3','4');
   IF was_growing=still_growing AND NEW.state->'powerOutage' IS NOT DISTINCT FROM OLD.state->'powerOutage' THEN RETURN NEW; END IF;
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||NEW.user_id::text,0));
 tick:=public.kq_room_life_now();
 PERFORM public.kq_room_life_game_edge(NEW.user_id,tick);
 IF TG_OP='INSERT' AND still_growing AND NEW.state#>>'{warehouse,version}'='2'
   AND NEW.state#>>'{warehouse,zoneId}'=NEW.warehouse_zone_id AND NOT (NEW.state ? 'campaign')
   AND NOT EXISTS (
     SELECT FROM jsonb_array_elements(public.kq_room_life_devices(NEW.state#>'{warehouse,sourceState}')) f
     WHERE NOT EXISTS(SELECT FROM public.kq_room_life tracked
       WHERE tracked.user_id=NEW.user_id AND tracked.asset_id=f->>'assetId' AND tracked.code=f->>'code')
   ) THEN
   INSERT INTO public.kq_room_life_crop_service(run_id,user_id,zone_id,since)
   VALUES(NEW.id,NEW.user_id,NEW.warehouse_zone_id,tick);
 ELSIF TG_OP='UPDATE' AND was_growing AND NEW.status='active'
   AND NEW.state->>'stageIndex'='5' AND NEW.state ? 'cultureCycle' THEN
   SELECT * INTO crop FROM public.kq_room_life_crop_service WHERE run_id=NEW.id AND user_id=NEW.user_id FOR UPDATE;
   IF NOT FOUND OR crop.delivered IS NOT NULL OR tick<=crop.since THEN RETURN NEW; END IF;
   policy:=public.rpc_kq_game_clock_cutover();
   duration:=public.kq_game_elapsed_seconds(crop.since,tick,policy);
   WITH observed AS (
     SELECT service->crop.zone_id AS coverage,
      sum(public.kq_game_elapsed_seconds(greatest(since,crop.since),least(until_at,tick),policy)) AS seconds
     FROM public.kq_room_life_service_history
     WHERE user_id=crop.user_id AND since<tick AND until_at>crop.since AND service ? crop.zone_id
     GROUP BY 1
   ), periods AS (
     SELECT coverage,seconds FROM observed
     UNION ALL SELECT '{"airCoveredAreaM2":0,"airQualityPoints":0,"airPowerMilliWatts":0}'::jsonb,
       duration-coalesce(sum(seconds),0) FROM observed HAVING duration>coalesce(sum(seconds),0)
   )
   SELECT jsonb_agg(jsonb_build_object('coverage',coverage,'seconds',seconds) ORDER BY coverage::text)
   INTO summary FROM periods;
   IF summary IS NOT NULL THEN
     UPDATE public.kq_room_life_crop_service SET delivered=jsonb_build_object(
       'zoneId',crop.zone_id,'totalSeconds',public.kq_game_elapsed_seconds(crop.since,tick,policy),'periods',summary)
     WHERE run_id=crop.run_id;
   END IF;
 END IF;
 RETURN NEW;
END $$;

CREATE FUNCTION public.kq_room_life_on_layout() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT EXISTS(SELECT FROM public.kq_room_life_preview_accounts WHERE user_id=NEW.user_id) THEN RETURN NEW; END IF;
 IF TG_OP='UPDATE' AND NEW.state IS NOT DISTINCT FROM OLD.state AND NEW.culture_assets IS NOT DISTINCT FROM OLD.culture_assets
 THEN RETURN NEW; END IF;
 PERFORM public.kq_room_life_game_edge(NEW.user_id,NULL);
 RETURN NEW;
END $$;
CREATE TRIGGER kq_room_life_on_run AFTER INSERT OR UPDATE OF status,state ON public.kq_runs
 FOR EACH ROW EXECUTE FUNCTION public.kq_room_life_on_run();
CREATE TRIGGER kq_room_life_on_layout AFTER INSERT OR UPDATE OF state,culture_assets ON public.kq_warehouse_layouts
 FOR EACH ROW EXECUTE FUNCTION public.kq_room_life_on_layout();
REVOKE ALL ON FUNCTION public.kq_room_life_game_edge(uuid,timestamptz),public.kq_room_life_on_run(),public.kq_room_life_on_layout()
 FROM PUBLIC,anon,authenticated,service_role;

CREATE TABLE public.kq_room_life_service_history (
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, since timestamptz NOT NULL, until_at timestamptz NOT NULL,
 service jsonb NOT NULL, PRIMARY KEY(user_id,since), CHECK (until_at>since)
);
ALTER TABLE public.kq_room_life_service_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.kq_room_life_service_history FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.kq_room_life_operating_plan(who uuid,plan jsonb) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_set(plan,'{roomEquipment}',(
  SELECT coalesce(jsonb_agg(f ORDER BY ord),'[]'::jsonb)
  FROM jsonb_array_elements(coalesce(plan->'roomEquipment','[]')) WITH ORDINALITY AS item(f,ord)
  WHERE (public.kq_room_life_view(who,f->>'assetId')->>'operational')::boolean IS TRUE
 )) || CASE WHEN plan ? 'airPlacements' THEN jsonb_build_object('airPlacements',(
  SELECT coalesce(jsonb_agg(f ORDER BY ord),'[]'::jsonb)
  FROM jsonb_array_elements(plan->'airPlacements') WITH ORDINALITY AS item(f,ord)
  WHERE coalesce((public.kq_room_life_view(who,f->>'assetId')->>'operational')::boolean,true)
 )) ELSE '{}'::jsonb END;
$$;

CREATE FUNCTION public.kq_room_life_settle(who uuid,prior public.kq_room_life_cursor,tick timestamptz) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE t timestamptz:=prior.since; stop_at timestamptz; candidate timestamptz; plan jsonb; alloc jsonb;
 f jsonb; remaining numeric; started timestamptz; policy timestamptz:=public.rpc_kq_game_clock_cutover();
BEGIN
 IF tick<prior.since THEN RAISE EXCEPTION 'room_life_transition_out_of_order'; END IF;
 IF cardinality(prior.zones)=0 THEN RETURN; END IF;
 WHILE t<tick LOOP
   plan:=public.kq_room_life_operating_plan(who,prior.plan);
   alloc:=public.kq_room_life_all_services(plan);
   stop_at:=tick;
   FOR f IN SELECT value FROM jsonb_array_elements(public.kq_room_life_devices(plan))
       WHERE value ? 'assetId' AND alloc#>ARRAY['cellsByFixture',value->>'id'] ?| prior.zones
       AND EXISTS(SELECT FROM public.kq_room_life l WHERE l.user_id=who AND l.asset_id=value->>'assetId') LOOP
     SELECT l.usable_seconds-coalesce((SELECT sum(public.kq_game_elapsed_seconds(lower(r),upper(r),policy))
                FROM unnest(l.used_ranges) r),0),greatest(t,l.enrolled_at,l.repaired_at)
     INTO STRICT remaining,started
     FROM public.kq_room_life l WHERE l.user_id=who AND l.asset_id=f->>'assetId';
     IF public.kq_game_elapsed_seconds(started,tick,policy)>=remaining THEN
       -- The existing inverse rounds forward at the speed change; guard against
       -- a sub-microsecond inversion rounding down before the threshold.
       candidate:=public.kq_game_elapsed_deadline(started,remaining,policy);
       IF public.kq_game_elapsed_seconds(started,candidate,policy)<remaining THEN
         candidate:=candidate+interval '1 microsecond';
       END IF;
       stop_at:=least(stop_at,candidate);
     END IF;
   END LOOP;
   IF stop_at<=t THEN RAISE EXCEPTION 'room_life_transition_not_advancing'; END IF;
   INSERT INTO public.kq_room_life_service_history VALUES(who,t,stop_at,(
    SELECT coalesce(jsonb_object_agg(zone,metrics),'{}') FROM jsonb_each(alloc->'service') AS item(zone,metrics)
    WHERE zone=ANY(prior.zones)
   ));
   PERFORM public.kq_room_life_close_segment(who,gen_random_uuid(),plan,prior.zones,t,stop_at);
   t:=stop_at;
 END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.kq_room_life_operating_plan(uuid,jsonb),
 public.kq_room_life_settle(uuid,public.kq_room_life_cursor,timestamptz) FROM PUBLIC,anon,authenticated,service_role;

-- One third of the actual unit price, rounded to the nearest cent.
-- Unknown paid basis is not a free repair or a made-up catalogue price.
CREATE FUNCTION public.kq_room_life_repair_price(who uuid,owned jsonb) RETURNS integer
LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE strength text; base_price numeric;
BEGIN
 SELECT p.strength INTO strength FROM public.arena_chanvrier_profiles p WHERE p.user_id=who;
 IF NOT FOUND THEN RAISE EXCEPTION 'room_life_machine_unavailable'; END IF;
 IF strength='handyperson' THEN RETURN 0; END IF;
 IF jsonb_typeof(owned->'purchaseUnitCents') IS DISTINCT FROM 'number' THEN RETURN NULL; END IF;
 base_price:=(owned->>'purchaseUnitCents')::numeric;
 IF base_price<0 OR base_price>2147483647 OR trunc(base_price)<>base_price THEN RETURN NULL; END IF;
 RETURN round(base_price/3)::integer;
END $$;
REVOKE ALL ON FUNCTION public.kq_room_life_repair_price(uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;

CREATE TABLE public.kq_room_life_repair_actions(
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, request_key uuid NOT NULL,
 expected integer NOT NULL, expected_cost_cents integer NOT NULL CHECK(expected_cost_cents BETWEEN 0 AND 715827882), asset_id text NOT NULL,
 receipt jsonb NOT NULL, PRIMARY KEY(user_id,request_key)
);
ALTER TABLE public.kq_room_life_repair_actions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.kq_room_life_repair_actions FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.kq_room_life_repair_action(who uuid,wanted text,expected_rev integer,expected_cost integer,key uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE prev public.kq_room_life_repair_actions%ROWTYPE; tick timestamptz; rev integer;
 result jsonb; owned jsonb; cost integer; cash integer; lamp boolean:=false;
BEGIN
 IF key IS NULL OR expected_rev IS NULL OR expected_cost IS NULL OR expected_cost NOT BETWEEN 0 AND 715827882
 THEN RAISE EXCEPTION 'room_life_repair_invalid'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||who::text,0));
 SELECT * INTO prev FROM public.kq_room_life_repair_actions WHERE user_id=who AND request_key=key;
 IF FOUND THEN
   IF (prev.asset_id,prev.expected,prev.expected_cost_cents) IS DISTINCT FROM (wanted,expected_rev,expected_cost)
   THEN RAISE EXCEPTION 'room_life_repair_mismatch'; END IF;
   RETURN prev.receipt||'{"replayed":true}'::jsonb;
 END IF;
 owned:=public.kq_room_life_asset(who,wanted);
 IF owned IS NULL THEN
   owned:=public.kq_light_meter_asset(who,wanted);
   lamp:=owned IS NOT NULL;
 END IF;
 IF owned IS NULL THEN RAISE EXCEPTION 'room_life_machine_unavailable'; END IF;
 IF lamp THEN
   SELECT revision INTO rev FROM public.kq_light_meter_trial WHERE user_id=who AND asset_id=wanted;
 ELSE
   SELECT revision INTO rev FROM public.kq_room_life WHERE user_id=who AND asset_id=wanted;
 END IF;
 IF rev IS DISTINCT FROM expected_rev THEN RAISE EXCEPTION 'room_life_state_changed'; END IF;
 cost:=public.kq_room_life_repair_price(who,owned);
 IF cost IS NULL OR expected_cost<>cost THEN RAISE EXCEPTION 'room_life_price_changed'; END IF;
 -- A lost reply reaches the stored receipt above before settlement or any debit.
 IF cost>0 THEN PERFORM public.kq_business_settle(who); END IF;
 SELECT cash_cents INTO cash FROM public.kq_equipment_wallets WHERE user_id=who FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'room_life_machine_unavailable'; END IF;
 IF cash<cost THEN RAISE EXCEPTION 'room_life_insufficient_cash'; END IF;
 tick:=public.kq_room_life_now();
 PERFORM public.kq_room_life_game_edge(who,tick);
 IF lamp THEN
   result:=public.kq_light_meter_reset(who,wanted,tick);
 ELSE
   result:=public.kq_room_life_reset(who,wanted,tick);
 END IF;
 IF cost>0 THEN
   PERFORM public.kq_treasury_initialize(who);
   UPDATE public.kq_equipment_wallets SET cash_cents=cash_cents-cost,updated_at=now() WHERE user_id=who;
   PERFORM public.kq_treasury_pair(who,'maintenance','room-life-repair:'||key::text,tick,'expense_maintenance','suspense',cost,owned->>'code');
   UPDATE public.kq_commerce_accounts SET revision=revision+1 WHERE user_id=who;
 END IF;
 PERFORM public.kq_room_life_game_edge(who,tick); -- same instant: rebuild coverage, no extra wear
 result:=result||jsonb_build_object('replayed',false,'paidCents',cost,'repairCents',cost,'cashCents',cash-cost);
 INSERT INTO public.kq_room_life_repair_actions VALUES(who,key,expected_rev,expected_cost,wanted,result);
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.kq_room_life_repair_action(uuid,text,integer,integer,uuid) FROM PUBLIC,anon,authenticated,service_role;

-- Project uncommitted service in memory so an idle page read never writes or
-- mistakes an automatically reassigned backup for an unused machine.
CREATE FUNCTION public.kq_room_life_live_view(who uuid,wanted text,tick timestamptz) RETURNS jsonb
LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE c public.kq_room_life_cursor%ROWTYPE; life public.kq_room_life%ROWTYPE;
 t timestamptz; edge_at timestamptz; candidate timestamptz; policy timestamptz:=public.rpc_kq_game_clock_cutover();
 plan jsonb; alloc jsonb; f jsonb; delta numeric;
 balance jsonb:='{}'; working text[]; id text; left_now numeric; quota bigint; remaining bigint;
BEGIN
 SELECT * INTO life FROM public.kq_room_life WHERE user_id=who AND asset_id=wanted;
 IF NOT FOUND THEN RETURN NULL; END IF;
 SELECT * INTO c FROM public.kq_room_life_cursor WHERE user_id=who;
 SELECT coalesce(jsonb_object_agg(l.asset_id,greatest(0,l.usable_seconds-coalesce((
   SELECT sum(public.kq_game_elapsed_seconds(lower(r),upper(r),policy)) FROM unnest(l.used_ranges) r
 ),0))),'{}') INTO balance FROM public.kq_room_life l
 WHERE l.user_id=who AND (l.asset_id=wanted OR EXISTS(
   SELECT FROM jsonb_array_elements(public.kq_room_life_devices(c.plan)) fixture WHERE fixture->>'assetId'=l.asset_id));
 t:=c.since;
 IF isfinite(tick) AND cardinality(c.zones)>0 THEN
  WHILE t<tick LOOP
   plan:=jsonb_set(c.plan,'{roomEquipment}',(SELECT coalesce(jsonb_agg(fixture ORDER BY ord),'[]'::jsonb)
     FROM jsonb_array_elements(coalesce(c.plan->'roomEquipment','[]')) WITH ORDINALITY AS item(fixture,ord)
     WHERE coalesce((balance->>(fixture->>'assetId'))::numeric,0)>0))
   ||CASE WHEN c.plan ? 'airPlacements' THEN jsonb_build_object('airPlacements',(
    SELECT coalesce(jsonb_agg(fixture ORDER BY ord),'[]'::jsonb)
    FROM jsonb_array_elements(c.plan->'airPlacements') WITH ORDINALITY AS item(fixture,ord)
    WHERE coalesce((balance->>(fixture->>'assetId'))::numeric,1)>0
   )) ELSE '{}'::jsonb END;
   alloc:=public.kq_room_life_all_services(plan);
   edge_at:=tick; working:='{}';
   FOR f IN SELECT value FROM jsonb_array_elements(public.kq_room_life_devices(plan))
     WHERE value ? 'assetId' AND alloc#>ARRAY['cellsByFixture',value->>'id'] ?| c.zones
     AND balance ? (value->>'assetId') LOOP
    id:=f->>'assetId'; working:=array_append(working,id);
    left_now:=(balance->>id)::numeric;
    IF public.kq_game_elapsed_seconds(t,tick,policy)>=left_now THEN
     candidate:=public.kq_game_elapsed_deadline(t,left_now,policy);
     IF public.kq_game_elapsed_seconds(t,candidate,policy)<left_now THEN candidate:=candidate+interval '1 microsecond'; END IF;
     edge_at:=least(edge_at,candidate);
    END IF;
   END LOOP;
   IF edge_at<=t THEN RAISE EXCEPTION 'room_life_transition_not_advancing'; END IF;
   delta:=public.kq_game_elapsed_seconds(t,edge_at,policy);
   FOREACH id IN ARRAY working LOOP
    balance:=jsonb_set(balance,ARRAY[id],to_jsonb(greatest(0,(balance->>id)::numeric-delta)));
   END LOOP;
   t:=edge_at;
  END LOOP;
 END IF;
 quota:=life.usable_seconds;
 remaining:=ceil((balance->>wanted)::numeric)::bigint;
 RETURN jsonb_build_object('assetId',wanted,'usedSeconds',quota-remaining,'remainingSeconds',remaining,
   'operational',remaining>0,'usableSeconds',quota,'revision',life.revision);
END $$;
REVOKE ALL ON FUNCTION public.kq_room_life_live_view(uuid,text,timestamptz) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.rpc_kq_room_life_read(p_user_id uuid,p_asset_id text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb; owned jsonb; cash integer;
BEGIN
 IF NOT EXISTS(SELECT FROM public.kq_room_life_preview_accounts WHERE user_id=p_user_id)
 THEN RAISE EXCEPTION 'room_life_preview_disabled'; END IF;
 owned:=public.kq_room_life_asset(p_user_id,p_asset_id);
 IF owned IS NOT NULL THEN
   result:=public.kq_room_life_live_view(p_user_id,p_asset_id,public.kq_room_life_now());
 ELSE
   owned:=public.kq_light_meter_asset(p_user_id,p_asset_id);
   IF owned IS NOT NULL THEN
     result:=public.kq_light_meter_view(p_user_id,p_asset_id,public.kq_room_life_now());
   END IF;
 END IF;
 IF owned IS NULL THEN RAISE EXCEPTION 'room_life_machine_unavailable'; END IF;
 SELECT cash_cents INTO cash FROM public.kq_equipment_wallets WHERE user_id=p_user_id;
 IF result IS NULL OR cash IS NULL THEN RAISE EXCEPTION 'room_life_machine_unavailable'; END IF;
 RETURN result||jsonb_build_object('repairCents',public.kq_room_life_repair_price(p_user_id,owned),'cashCents',cash);
END $$;

CREATE FUNCTION public.rpc_kq_room_life_repair(p_user_id uuid,p_asset_id text,p_revision integer,p_expected_cost_cents integer,p_request_key uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT EXISTS(SELECT FROM public.kq_room_life_preview_accounts WHERE user_id=p_user_id)
 THEN RAISE EXCEPTION 'room_life_preview_disabled'; END IF;
 RETURN public.kq_room_life_repair_action(p_user_id,p_asset_id,p_revision,p_expected_cost_cents,p_request_key);
END $$;
REVOKE ALL ON FUNCTION public.rpc_kq_room_life_read(uuid,text),public.rpc_kq_room_life_repair(uuid,text,integer,integer,uuid)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_room_life_read(uuid,text),public.rpc_kq_room_life_repair(uuid,text,integer,integer,uuid) TO service_role;
-- Private light-hour observation, independent from quote, harvest and legacy wear.
-- A sim day is 14,400 normalized seconds, so a displayed game hour is 600.
-- The dawn is anchored to the crop's own planting date, not browser time.
-- Age-driven crops keep an 18-game-hour timer throughout (game convention);
-- their existing milestone dates do not depend on that timer.
CREATE FUNCTION public.kq_light_on_prefix(age numeric, lit integer) RETURNS numeric
LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 SELECT floor(greatest(age,0)/14400)*lit*600
     + least(mod(greatest(age,0),14400),lit*600)
$$;

CREATE FUNCTION public.kq_light_on_seconds(
  planted timestamptz, transition timestamptz, begins timestamptz, ends timestamptz, cutover timestamptz,
  after_transition_hours integer DEFAULT 12
) RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE WHEN planted IS NULL OR transition IS NULL OR begins IS NULL OR ends IS NULL
    OR NOT (isfinite(planted) AND isfinite(transition) AND isfinite(begins) AND isfinite(ends))
    OR transition<=planted OR after_transition_hours IS NULL OR after_transition_hours NOT IN (12,18) THEN NULL
    WHEN ends<=begins OR ends<=planted THEN 0
    ELSE public.kq_light_on_prefix(public.kq_game_elapsed_seconds(planted,least(ends,transition),cutover),18)
        - public.kq_light_on_prefix(public.kq_game_elapsed_seconds(planted,least(begins,transition),cutover),18)
        + public.kq_light_on_prefix(public.kq_game_elapsed_seconds(planted,greatest(ends,transition),cutover),after_transition_hours)
        - public.kq_light_on_prefix(public.kq_game_elapsed_seconds(planted,greatest(begins,transition),cutover),after_transition_hours)
    END
$$;

CREATE TABLE public.kq_light_meter_trial(
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 asset_id text NOT NULL, used_seconds numeric NOT NULL DEFAULT 0,
 usable_seconds bigint NOT NULL DEFAULT 10512000 CHECK (usable_seconds>0),
 revision integer NOT NULL DEFAULT 0,
 repaired_at timestamptz,
 CHECK (used_seconds BETWEEN 0 AND usable_seconds),
 PRIMARY KEY(user_id,asset_id)
);
ALTER TABLE public.kq_light_meter_trial ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.kq_light_meter_trial FROM PUBLIC,anon,authenticated,service_role;

-- This is a separate, per-run finalized exposure, never a battery estimate.
-- The anchor is inserted only with a new, zone-local run in the preview.
CREATE TABLE public.kq_light_crop_anchor(
 run_id uuid PRIMARY KEY REFERENCES public.kq_runs(id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 zone_id text NOT NULL
);
ALTER TABLE public.kq_light_crop_anchor ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.kq_light_crop_anchor FROM PUBLIC,anon,authenticated,service_role;

CREATE TABLE public.kq_light_crop_exposure(
 run_id uuid NOT NULL REFERENCES public.kq_light_crop_anchor(run_id) ON DELETE CASCADE,
 asset_id text NOT NULL,
 planned_seconds numeric NOT NULL CHECK(planned_seconds>=0),
 missing_seconds numeric NOT NULL CHECK(missing_seconds BETWEEN 0 AND planned_seconds),
 PRIMARY KEY(run_id,asset_id)
);
ALTER TABLE public.kq_light_crop_exposure ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.kq_light_crop_exposure FROM PUBLIC,anon,authenticated,service_role;

CREATE TABLE public.kq_light_meter_cursor(
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 asset_id text NOT NULL, since timestamptz NOT NULL,
 planted timestamptz NOT NULL, transition timestamptz NOT NULL, cutover timestamptz,
 run_id uuid NOT NULL, planned_weight numeric NOT NULL CHECK(planned_weight>=1),
 after_hours integer NOT NULL CHECK(after_hours IN (12,18)),
 PRIMARY KEY(user_id,asset_id),
 FOREIGN KEY(user_id,asset_id) REFERENCES public.kq_light_meter_trial(user_id,asset_id) ON DELETE CASCADE
);
ALTER TABLE public.kq_light_meter_cursor ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.kq_light_meter_cursor FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.kq_light_meter_edge(who uuid,tick timestamptz) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE policy timestamptz;
BEGIN
 IF NOT EXISTS(SELECT FROM public.kq_room_life_preview_accounts WHERE user_id=who) THEN RETURN; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||who::text,0));
 IF tick IS NULL OR NOT isfinite(tick) OR EXISTS(SELECT FROM public.kq_light_meter_cursor c
   WHERE c.user_id=who AND c.since>tick) THEN RAISE EXCEPTION 'room_life_transition_out_of_order'; END IF;
 policy:=public.rpc_kq_game_clock_cutover();

 -- Close only the intervals that were powered and assigned before this edge.
 -- A clock cutover announced after the previous observation must also be applied.
 WITH demand AS MATERIALIZED (
   SELECT c.asset_id,c.run_id,c.planned_weight,m.usable_seconds-m.used_seconds AS available,
    public.kq_light_on_seconds(c.planted,
      CASE WHEN c.cutover IS NULL AND policy IS NOT NULL AND c.transition>policy
        THEN public.kq_retime_culture_deadline(c.transition,policy) ELSE c.transition END,
      c.since,tick,coalesce(c.cutover,policy),c.after_hours) AS required
   FROM public.kq_light_meter_cursor c JOIN public.kq_light_meter_trial m USING(user_id,asset_id)
   WHERE c.user_id=who AND c.since<tick
 ), used AS (
   UPDATE public.kq_light_meter_trial m SET used_seconds=m.used_seconds+least(d.available,d.required)
   FROM demand d WHERE m.user_id=who AND m.asset_id=d.asset_id AND d.required>0 AND d.available>0
   RETURNING m.asset_id
 )
 INSERT INTO public.kq_light_crop_exposure(run_id,asset_id,planned_seconds,missing_seconds)
 SELECT d.run_id,d.asset_id,d.required*d.planned_weight,greatest(0,d.required-d.available)
 FROM demand d JOIN public.kq_light_crop_anchor run ON run.run_id=d.run_id AND run.user_id=who
 WHERE d.required>0
 ON CONFLICT(run_id,asset_id) DO UPDATE SET
   planned_seconds=kq_light_crop_exposure.planned_seconds+excluded.planned_seconds,
   missing_seconds=kq_light_crop_exposure.missing_seconds+excluded.missing_seconds;
 DELETE FROM public.kq_light_meter_cursor WHERE user_id=who;

 INSERT INTO public.kq_light_meter_trial(user_id,asset_id)
 SELECT who,a->>'id' FROM public.kq_warehouse_layouts w
 CROSS JOIN LATERAL jsonb_array_elements(coalesce(w.culture_assets,'[]'::jsonb)) a
 WHERE w.user_id=who AND a->'lightMeter'='1'::jsonb AND a->'quantity'='1'::jsonb
  AND a->>'kind'='device' AND public.kq_warehouse_device(a->>'code')->>'kind'='lighting'
 ON CONFLICT DO NOTHING;

 -- A duplicate crop for one zone is ambiguous: skip its meter rather than
 -- crediting both schedules to the same physical lamp.
 INSERT INTO public.kq_light_meter_cursor
 WITH live AS (
   SELECT r.id AS run_id, r.warehouse_zone_id, r.state,
    count(*) OVER(PARTITION BY r.warehouse_zone_id) AS concurrent
   FROM public.kq_runs r WHERE r.user_id=who AND r.status='active'
   AND r.warehouse_zone_id IS NOT NULL AND coalesce(r.state->>'stageIndex','0') IN ('0','1','2','3','4')
 ), timed AS (
   SELECT run_id,warehouse_zone_id,
    (state#>>'{cultureCycle,plantedAt}')::timestamptz AS planted,
    (state#>>'{cultureCycle,events,2,opensAt}')::timestamptz AS transition,
    (state#>>'{cultureCycle,spedUpAt}')::timestamptz AS saved_cutover,
    CASE WHEN state#>>'{cultivationProfile,development,flowering}'='age' THEN 18 ELSE 12 END AS after_hours
   FROM live WHERE concurrent=1 AND state->'powerOutage' IS DISTINCT FROM 'true'::jsonb
    AND state->'cultureDead' IS DISTINCT FROM 'true'::jsonb
    AND state#>>'{cultureCycle,version}'='1' AND state#>>'{cultureCycle,profileVersion}'='2'
    AND state#>>'{cultivationProfile,development,flowering}' IN ('photoperiod','age')
    AND state#>>'{cultureCycle,events,2,id}'='flowering'
    AND state#>>'{cultureCycle,migratedAt}' IS NULL AND NOT(state ? 'campaign')
    AND state#>>'{warehouse,version}'='2' AND state#>>'{warehouse,zoneId}'=warehouse_zone_id
 ), installed AS (
   SELECT a->>'id' AS asset_id, r.planted, r.transition, r.saved_cutover,r.run_id,r.after_hours,
    (SELECT coalesce(sum((other->>'quantity')::numeric),0)
     FROM jsonb_array_elements(coalesce(w.culture_assets,'[]'::jsonb)) other
     WHERE other->>'zoneId'=r.warehouse_zone_id AND other->>'kind'='device' AND other->>'code'=z->>'lightingCode') AS unit_count
   FROM public.kq_warehouse_layouts w
   CROSS JOIN LATERAL jsonb_array_elements(coalesce(w.culture_assets,'[]'::jsonb)) a
   CROSS JOIN LATERAL jsonb_array_elements(coalesce(w.state->'zones','[]'::jsonb)) z
   JOIN timed r ON r.warehouse_zone_id=z->>'id'
   JOIN public.kq_light_meter_trial m ON m.user_id=who AND m.asset_id=a->>'id'
   WHERE w.user_id=who AND a->'lightMeter'='1'::jsonb AND a->'quantity'='1'::jsonb
    AND a->>'kind'='device' AND a->>'zoneId'=z->>'id' AND a->>'code'=z->>'lightingCode'
    AND z->'active'='true'::jsonb
 )
 SELECT who,asset_id,tick,planted,
   CASE WHEN saved_cutover IS NULL AND policy IS NOT NULL AND transition>policy
     THEN public.kq_retime_culture_deadline(transition,policy) ELSE transition END,
   coalesce(saved_cutover,policy),run_id,
   greatest(1,unit_count/count(*) OVER(PARTITION BY run_id)),after_hours
 FROM installed WHERE planted IS NOT NULL AND transition>planted;
END $$;

CREATE FUNCTION public.kq_light_meter_observe(who uuid,wanted text,tick timestamptz) RETURNS numeric
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT least(m.usable_seconds,m.used_seconds+coalesce(public.kq_light_on_seconds(c.planted,
   CASE WHEN c.cutover IS NULL AND p.cutover IS NOT NULL AND c.transition>p.cutover
      THEN public.kq_retime_culture_deadline(c.transition,p.cutover) ELSE c.transition END,
   c.since,tick,coalesce(c.cutover,p.cutover),c.after_hours),0))
 FROM public.kq_light_meter_trial m
 LEFT JOIN public.kq_light_meter_cursor c USING(user_id,asset_id)
 CROSS JOIN LATERAL (SELECT public.rpc_kq_game_clock_cutover() AS cutover) p
 WHERE m.user_id=who AND m.asset_id=wanted
$$;

CREATE FUNCTION public.kq_light_meter_on_change() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT EXISTS(SELECT FROM public.kq_room_life_preview_accounts WHERE user_id=NEW.user_id) THEN RETURN NEW; END IF;
 IF TG_OP='INSERT' AND TG_TABLE_NAME='kq_runs' THEN
   IF NEW.status='active' AND NEW.warehouse_zone_id IS NOT NULL AND NEW.state#>>'{warehouse,version}'='2'
    AND NEW.state#>>'{warehouse,zoneId}'=NEW.warehouse_zone_id AND NOT(NEW.state ? 'campaign')
    AND NEW.state#>>'{cultureCycle,version}'='1' AND NEW.state#>>'{cultureCycle,profileVersion}'='2'
    AND NEW.state#>>'{cultureCycle,migratedAt}' IS NULL AND NEW.state#>>'{cultivationProfile,development,flowering}' IN ('photoperiod','age')
   THEN INSERT INTO public.kq_light_crop_anchor VALUES(NEW.id,NEW.user_id,NEW.warehouse_zone_id); END IF;
 ELSIF TG_OP='UPDATE' AND TG_TABLE_NAME='kq_runs' THEN
   IF (NEW.status,NEW.warehouse_zone_id,NEW.state->'powerOutage',NEW.state->'stageIndex',NEW.state->'cultureDead',
       NEW.state#>'{cultureCycle,events,2,opensAt}',NEW.state#>'{cultureCycle,spedUpAt}')
      IS NOT DISTINCT FROM
      (OLD.status,OLD.warehouse_zone_id,OLD.state->'powerOutage',OLD.state->'stageIndex',OLD.state->'cultureDead',
       OLD.state#>'{cultureCycle,events,2,opensAt}',OLD.state#>'{cultureCycle,spedUpAt}') THEN RETURN NEW; END IF;
 ELSIF TG_OP='UPDATE' THEN
   IF NEW.state->'zones' IS NOT DISTINCT FROM OLD.state->'zones'
      AND NEW.culture_assets IS NOT DISTINCT FROM OLD.culture_assets THEN RETURN NEW; END IF;
 END IF;
 PERFORM public.kq_light_meter_edge(NEW.user_id,public.kq_room_life_now());
 RETURN NEW;
END $$;
CREATE TRIGGER kq_light_meter_on_run AFTER INSERT OR UPDATE OF status,state,warehouse_zone_id ON public.kq_runs
 FOR EACH ROW EXECUTE FUNCTION public.kq_light_meter_on_change();
CREATE TRIGGER kq_light_meter_on_layout AFTER INSERT OR UPDATE OF state,culture_assets ON public.kq_warehouse_layouts
 FOR EACH ROW EXECUTE FUNCTION public.kq_light_meter_on_change();

REVOKE ALL ON FUNCTION public.kq_light_on_prefix(numeric,integer),
 public.kq_light_on_seconds(timestamptz,timestamptz,timestamptz,timestamptz,timestamptz,integer),
 public.kq_light_meter_observe(uuid,text,timestamptz), public.kq_light_meter_edge(uuid,timestamptz),
 public.kq_light_meter_on_change() FROM PUBLIC,anon,authenticated,service_role;

-- Extend the same private per-instance status and receipt flow to lighting.
-- Owning two identical models does not make either repairable by the other's id.
CREATE FUNCTION public.kq_light_meter_asset(who uuid,wanted text) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT a FROM public.kq_warehouse_layouts w
 CROSS JOIN LATERAL jsonb_array_elements(coalesce(w.culture_assets,'[]'::jsonb)) a
 JOIN public.kq_light_meter_trial l ON l.user_id=who AND l.asset_id=a->>'id'
 WHERE w.user_id=who AND a->>'id'=wanted AND a->'lightMeter'='1'::jsonb
  AND a->'quantity'='1'::jsonb AND a->>'kind'='device'
  AND public.kq_warehouse_device(a->>'code')->>'kind'='lighting'
$$;

CREATE FUNCTION public.kq_light_meter_view(who uuid,wanted text,tick timestamptz) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_build_object('assetId',m.asset_id,'revision',m.revision,
   'usedSeconds',floor(o.used)::bigint,'remainingSeconds',m.usable_seconds-floor(o.used)::bigint,
   'usableSeconds',m.usable_seconds,'operational',o.used<m.usable_seconds)
 FROM public.kq_light_meter_trial m
 CROSS JOIN LATERAL (SELECT public.kq_light_meter_observe(who,wanted,tick) AS used) o
 WHERE m.user_id=who AND m.asset_id=wanted
$$;

CREATE FUNCTION public.kq_light_meter_reset(who uuid,wanted text,tick timestamptz) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE m public.kq_light_meter_trial%ROWTYPE;
BEGIN
 PERFORM public.kq_light_meter_edge(who,tick);
 SELECT * INTO m FROM public.kq_light_meter_trial WHERE user_id=who AND asset_id=wanted FOR UPDATE;
 IF NOT FOUND OR public.kq_light_meter_asset(who,wanted) IS NULL
   THEN RAISE EXCEPTION 'room_life_machine_unavailable'; END IF;
 IF m.used_seconds<m.usable_seconds THEN RAISE EXCEPTION 'room_life_still_operational'; END IF;
 UPDATE public.kq_light_meter_trial
   SET used_seconds=0,usable_seconds=2628000,repaired_at=tick,revision=revision+1
   WHERE user_id=who AND asset_id=wanted;
 PERFORM public.kq_light_meter_edge(who,tick);
 RETURN public.kq_light_meter_view(who,wanted,tick);
END $$;

REVOKE ALL ON FUNCTION public.kq_light_meter_asset(uuid,text),
 public.kq_light_meter_view(uuid,text,timestamptz), public.kq_light_meter_reset(uuid,text,timestamptz)
 FROM PUBLIC,anon,authenticated,service_role;

-- Finalized reads only: the running lamp clock cannot change the dried lot.
CREATE FUNCTION public.rpc_kq_room_life_crop_service(p_user_id uuid,p_run_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 WITH allowed AS (SELECT FROM public.kq_room_life_preview_accounts WHERE user_id=p_user_id),
 air AS (SELECT c.delivered FROM public.kq_room_life_crop_service c, allowed
   WHERE c.user_id=p_user_id AND c.run_id=p_run_id),
 light AS (
   SELECT jsonb_build_object('zoneId',a.zone_id,'plannedSeconds',sum(e.planned_seconds),
     'missingSeconds',sum(e.missing_seconds)) AS delivered
   FROM public.kq_light_crop_anchor a JOIN public.kq_light_crop_exposure e USING(run_id)
   JOIN public.kq_runs r ON r.id=a.run_id AND r.user_id=a.user_id, allowed
   WHERE a.user_id=p_user_id AND a.run_id=p_run_id AND r.state->>'stageIndex'='5'
    AND r.status IN ('active','completed')
    AND NOT EXISTS(SELECT FROM public.kq_light_meter_cursor c WHERE c.user_id=p_user_id AND c.run_id=p_run_id)
   GROUP BY a.zone_id
 )
 SELECT CASE WHEN air.delivered IS NULL AND light.delivered IS NULL THEN NULL
   ELSE coalesce(air.delivered,'{}'::jsonb) || CASE WHEN light.delivered IS NULL THEN '{}'::jsonb
    ELSE jsonb_build_object('lighting',light.delivered) END END
 FROM (SELECT 1) anchor LEFT JOIN air ON true LEFT JOIN light ON true
$$;
REVOKE ALL ON FUNCTION public.rpc_kq_room_life_crop_service(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_room_life_crop_service(uuid,uuid) TO service_role;

-- The cycle fee remains as it was. Only observed, opted-in exemplars on this
-- exact run skip the old condition increment; do not identify a lamp by SKU.
DO $$
DECLARE def text;
 start_anchor text:=$a$wear_before:=current_asset->'wearPercent';$a$;
 end_anchor text:=$a$'wearBefore',wear_before,'wearAfter',current_asset->'wearPercent'));$a$;
BEGIN
 def:=pg_get_functiondef('public.kq_warehouse_wear_on_completion()'::regprocedure);
 IF strpos(def,start_anchor)=0 OR strpos(def,end_anchor)=0 THEN RAISE EXCEPTION 'warehouse_metered_wear_anchor_changed'; END IF;
 EXECUTE replace(replace(def,start_anchor,$change$IF NOT COALESCE((
    frozen->'lightMeter'='1'::jsonb AND current_asset->'lightMeter'='1'::jsonb
    AND EXISTS(SELECT FROM public.kq_room_life_preview_accounts p WHERE p.user_id=NEW.user_id)
    AND EXISTS(SELECT FROM public.kq_light_crop_exposure m JOIN public.kq_light_crop_anchor run USING(run_id)
      WHERE m.run_id=NEW.id AND run.user_id=NEW.user_id AND m.asset_id=current_asset->>'id')
   ),false) THEN
   wear_before:=current_asset->'wearPercent';$change$),end_anchor,end_anchor||' END IF;');
END $$;

-- The offer is based on the unit's original funded price. A six-month repair
-- restores at most one quarter of a new unit's two-year reference value.
CREATE FUNCTION public.kq_light_resale_condition(who uuid,item jsonb,tick timestamptz) RETURNS jsonb
LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE m public.kq_light_meter_trial%ROWTYPE; used numeric; remaining numeric; paid numeric;
BEGIN
 IF item->'lightMeter' IS DISTINCT FROM '1'::jsonb OR item->'quantity' IS DISTINCT FROM '1'::jsonb
  OR item->>'kind' IS DISTINCT FROM 'device' OR public.kq_warehouse_device(item->>'code')->>'kind' IS DISTINCT FROM 'lighting'
  OR NOT EXISTS(SELECT FROM public.kq_room_life_preview_accounts WHERE user_id=who)
 THEN RETURN NULL; END IF;
 SELECT * INTO m FROM public.kq_light_meter_trial WHERE user_id=who AND asset_id=item->>'id';
 IF NOT FOUND THEN RAISE EXCEPTION 'warehouse_light_resale_unavailable'; END IF;
 used:=public.kq_light_meter_observe(who,m.asset_id,tick);
 IF used IS NULL THEN RAISE EXCEPTION 'warehouse_light_resale_unavailable'; END IF;
 remaining:=greatest(0,least(m.usable_seconds-used,10512000));
 paid:=(item->>'purchaseUnitCents')::numeric;
 RETURN jsonb_build_object('remainingSeconds',floor(remaining)::bigint,'broken',remaining=0,
   'wearPercent',CASE WHEN remaining=0 THEN 100 ELSE least(99.9,round(100*(1-remaining/10512000),1)) END,
   'resaleCents',floor(paid*remaining/10512000)::bigint);
END $$;

CREATE FUNCTION public.rpc_kq_light_resale_quote(p_user_id uuid,p_zone_id text,p_revision integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE inventory jsonb; rev integer; tick timestamptz:=public.kq_room_life_now();
BEGIN
 IF NOT EXISTS(SELECT FROM public.kq_room_life_preview_accounts WHERE user_id=p_user_id) THEN RETURN NULL; END IF;
 SELECT w.culture_assets,w.revision INTO inventory,rev FROM public.kq_warehouse_layouts w WHERE w.user_id=p_user_id;
 IF rev IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'warehouse_revision_changed'; END IF;
 RETURN (SELECT coalesce(jsonb_object_agg(a->>'id',q.state),'{}'::jsonb)
   FROM jsonb_array_elements(coalesce(inventory,'[]'::jsonb)) a
   CROSS JOIN LATERAL (SELECT public.kq_light_resale_condition(p_user_id,a,tick) AS state) q
   WHERE a->>'zoneId'=p_zone_id AND a->'lightMeter'='1'::jsonb AND q.state IS NOT NULL);
END $$;
REVOKE ALL ON FUNCTION public.kq_light_resale_condition(uuid,jsonb,timestamptz),
 public.rpc_kq_light_resale_quote(uuid,text,integer) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_light_resale_quote(uuid,text,integer) TO service_role;

-- Extend the locked transaction at its existing value check. Its wrappers,
-- journal, inventory transfer and idempotent receipt remain untouched.
DO $$
DECLARE
 def text;
 anchor text:=$a$floor((a->>'purchaseUnitCents')::NUMERIC*(a->>'quantity')::NUMERIC*(100-(a->>'wearPercent')::NUMERIC)/100)$a$;
 irrigation_guard constant text:=$a$IF p_next_state-'stationService'-'airService'-'zones'-'equipment'-'optionInventory'-'stationPlacements'
  IS DISTINCT FROM p_previous_state-'stationService'-'airService'-'zones'-'equipment'-'optionInventory'-'stationPlacements'
  OR p_next_state->'stationPlacements' IS DISTINCT FROM (CASE$a$;
BEGIN
 def:=pg_get_functiondef('public.kq_work_inner_warehouse_remove_zone(uuid,uuid,jsonb,integer,jsonb,jsonb,jsonb,jsonb,integer)'::regprocedure);
 IF length(def)-length(replace(def,anchor,''))<>length(anchor)
 THEN RAISE EXCEPTION 'warehouse_metered_resale_anchor_changed'; END IF;
 def:=replace(def,anchor,$change$coalesce((public.kq_light_resale_condition(p_user_id,a,public.kq_room_life_now())->>'resaleCents')::numeric,
  floor((a->>'purchaseUnitCents')::NUMERIC*(a->>'quantity')::NUMERIC*(100-(a->>'wearPercent')::NUMERIC)/100))$change$);
 -- The irrigation-era guard already exempts the derived service maps and
 -- restricts placement changes to removing the deleted zone's own link.
 -- Preserve that full guard, including the canonical placement comparison.
 IF length(def)-length(replace(def,irrigation_guard,''))=length(irrigation_guard) THEN
  EXECUTE def;
  RETURN;
 END IF;
 -- In the older schema these maps describe zones and must be recomputed.
 -- Existing BEFORE UPDATE validators still reject non-canonical service maps;
 -- the placement and all other raw plan fields remain under the same guard.
 anchor:=$a$p_next_state-'zones'-'equipment'-'optionInventory' IS DISTINCT FROM p_previous_state-'zones'-'equipment'-'optionInventory'$a$;
 IF length(def)-length(replace(def,anchor,''))<>length(anchor)
 THEN RAISE EXCEPTION 'warehouse_metered_resale_plan_anchor_changed'; END IF;
 EXECUTE replace(def,anchor,$change$(CASE WHEN EXISTS(
   SELECT FROM public.kq_room_life_preview_accounts p WHERE p.user_id=p_user_id
 ) THEN p_next_state-'zones'-'equipment'-'optionInventory'-'airService'-'stationService'
   IS DISTINCT FROM p_previous_state-'zones'-'equipment'-'optionInventory'-'airService'-'stationService'
 ELSE p_next_state-'zones'-'equipment'-'optionInventory'
   IS DISTINCT FROM p_previous_state-'zones'-'equipment'-'optionInventory' END)$change$);
END $$;

-- BEGIN PRIVATE IRRIGATION RUNTIME
-- Measure only a central pass confirmed by the existing water transaction.
-- Queued passes and manual watering journal entries are not pump service.
ALTER TABLE public.kq_warehouse_irrigation_cycles
 ADD COLUMN room_life_meter_key text,
 ADD COLUMN room_life_metered_seconds numeric CHECK(room_life_metered_seconds>=0);

CREATE TABLE public.kq_irrigation_runtime_trial(
 user_id uuid NOT NULL REFERENCES public.kq_equipment_wallets(user_id) ON DELETE CASCADE,
 meter_key text NOT NULL,
 used_seconds numeric NOT NULL DEFAULT 0 CHECK(used_seconds>=0),
 last_end timestamptz NOT NULL,
 first_service_at timestamptz NOT NULL,
 repaired_at timestamptz,
 revision int NOT NULL DEFAULT 0 CHECK(revision>=0),
 last_service_day int NOT NULL DEFAULT -1,
 service_days int NOT NULL DEFAULT 0 CHECK(service_days>=0),
 PRIMARY KEY(user_id,meter_key)
);
ALTER TABLE public.kq_irrigation_runtime_trial ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.kq_irrigation_runtime_trial FROM PUBLIC,anon,authenticated,service_role;

-- Historical placements keep a distinct position-based observation only.
-- A tracked placement must reference one owned, individually acquired unit.
CREATE FUNCTION public.kq_irrigation_runtime_key(p_user uuid,p_station text) RETURNS text
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT CASE WHEN NOT(s ? 'assetId') THEN 'station:'||p_station
  WHEN EXISTS(SELECT FROM jsonb_array_elements(coalesce(w.culture_assets,'[]'::jsonb)) a
      WHERE a->>'id'=s->>'assetId' AND a->>'code'='SIM-WATER-03'
       AND a->>'kind'='option' AND a->'pumpMeter'='1'::jsonb
       AND a->'quantity'='1'::jsonb AND a->'zoneId'='null'::jsonb)
   AND (SELECT count(*) FROM jsonb_array_elements(w.state->'stationPlacements') p
       WHERE p->>'code'='SIM-WATER-03' AND p->>'assetId'=s->>'assetId')=1
  THEN 'asset:'||(s->>'assetId') END
 FROM public.kq_warehouse_layouts w
 CROSS JOIN LATERAL jsonb_array_elements(coalesce(w.state->'stationPlacements','[]'::jsonb)) s
 WHERE w.user_id=p_user AND s->>'id'=p_station AND s->>'code'='SIM-WATER-03'
 AND EXISTS(SELECT FROM public.kq_room_life_preview_accounts WHERE user_id=p_user)
$$;
REVOKE ALL ON FUNCTION public.kq_irrigation_runtime_key(uuid,text) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.kq_irrigation_runtime_on_queue() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 -- Freeze the asset while this layout is installed. A layout update settles
 -- due passes against OLD.state, after the new row is already visible.
 NEW.room_life_meter_key:=public.kq_irrigation_runtime_key(NEW.user_id,NEW.station_id);
 NEW.room_life_metered_seconds:=NULL;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_irrigation_runtime_on_queue BEFORE INSERT ON public.kq_warehouse_irrigation_cycles
 FOR EACH ROW EXECUTE FUNCTION public.kq_irrigation_runtime_on_queue();
REVOKE ALL ON FUNCTION public.kq_irrigation_runtime_on_queue() FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.kq_irrigation_runtime_on_finish() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE previous_end timestamptz; observed_start timestamptz; elapsed numeric;
 first_service timestamptz; service_day int; cutover timestamptz;
BEGIN
 NEW.room_life_meter_key:=OLD.room_life_meter_key;
 NEW.room_life_metered_seconds:=OLD.room_life_metered_seconds;
 IF OLD.finished OR NOT NEW.finished OR NEW.reason IS NOT NULL OR OLD.room_life_metered_seconds IS NOT NULL
  OR OLD.room_life_meter_key IS NULL OR NOT isfinite(NEW.starts_at) OR NOT isfinite(NEW.ends_at)
  OR NOT EXISTS(SELECT FROM public.kq_room_life_preview_accounts WHERE user_id=NEW.user_id)
 THEN RETURN NEW; END IF;
 INSERT INTO public.kq_irrigation_runtime_trial(user_id,meter_key,last_end,first_service_at)
  VALUES(NEW.user_id,OLD.room_life_meter_key,NEW.starts_at,NEW.ends_at) ON CONFLICT DO NOTHING;
 SELECT last_end,coalesce(repaired_at,first_service_at) INTO STRICT previous_end,first_service FROM public.kq_irrigation_runtime_trial
  WHERE user_id=NEW.user_id AND meter_key=OLD.room_life_meter_key FOR UPDATE;
 observed_start:=greatest(previous_end,NEW.starts_at);
 cutover:=public.rpc_kq_game_clock_cutover();
 elapsed:=public.kq_game_elapsed_seconds(observed_start,NEW.ends_at,cutover);
 IF elapsed>0 THEN
   -- One working day at most, regardless of zones or number of passes.
   -- Keep measured motor time separate from the gameplay lifetime.
   service_day:=floor(public.kq_game_elapsed_seconds(first_service,NEW.ends_at,cutover)/14400)::int;
   UPDATE public.kq_irrigation_runtime_trial SET used_seconds=used_seconds+elapsed,last_end=NEW.ends_at,
      service_days=service_days+CASE WHEN service_day>last_service_day THEN 1 ELSE 0 END,
      last_service_day=greatest(last_service_day,service_day)
    WHERE user_id=NEW.user_id AND meter_key=OLD.room_life_meter_key;
 END IF;
 NEW.room_life_metered_seconds:=elapsed;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_irrigation_runtime_on_finish BEFORE UPDATE OF finished ON public.kq_warehouse_irrigation_cycles
 FOR EACH ROW EXECUTE FUNCTION public.kq_irrigation_runtime_on_finish();
REVOKE ALL ON FUNCTION public.kq_irrigation_runtime_on_finish() FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.kq_irrigation_runtime_read(p_user uuid,p_station text) RETURNS numeric
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT coalesce(i.used_seconds,0)
 FROM (SELECT public.kq_irrigation_runtime_key(p_user,p_station) AS key) meter
 LEFT JOIN public.kq_irrigation_runtime_trial i ON i.user_id=p_user AND i.meter_key=meter.key
 WHERE meter.key IS NOT NULL
$$;
REVOKE ALL ON FUNCTION public.kq_irrigation_runtime_read(uuid,text) FROM PUBLIC,anon,authenticated,service_role;

DO $$
DECLARE def text; anchor text:=$a$'stationId',s.id,'x',s.x,'y',s.y,'capacityLitres',60$a$;
BEGIN
 def:=pg_get_functiondef('public.kq_irrigation_snapshot(uuid,jsonb,timestamptz)'::regprocedure);
 IF strpos(def,anchor)=0 THEN RAISE EXCEPTION 'irrigation_runtime_snapshot_anchor_changed'; END IF;
 EXECUTE replace(def,anchor,anchor||$a$,'runtimeSeconds',public.kq_irrigation_runtime_read(p_user,s.id)$a$);
END $$;
-- END PRIVATE IRRIGATION RUNTIME

COMMIT;
