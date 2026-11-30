BEGIN;

-- Apply the same connection predicate to the two projections used by layout
-- guards, crop forecasts and the physical-unit stock register.
DO $migration$
DECLARE
  target regprocedure;
  body text;
  check_anchor text := 'owners := array_append(owners,station->>''id'');';
  reach_anchor text := 'WHERE abs(x-sx)+abs(y-sy)<=reach';
BEGIN
  FOREACH target IN ARRAY ARRAY[
    'public.kq_warehouse_station_service(jsonb)'::regprocedure,
    'public.kq_warehouse_preparation_station_coverage(jsonb)'::regprocedure
  ] LOOP
    body := pg_get_functiondef(target);
    IF strpos(body,check_anchor)=0 OR strpos(body,reach_anchor)=0 THEN
      RAISE EXCEPTION 'warehouse_station_links_unknown_projection';
    END IF;
    body := replace(body,check_anchor,$check$
      IF station ? 'zoneIds' THEN
        IF code <> 'SIM-WATER-03' OR jsonb_typeof(station->'zoneIds') IS DISTINCT FROM 'array' THEN
          RAISE EXCEPTION 'warehouse_options_invalid';
        END IF;
        IF EXISTS (SELECT 1 FROM jsonb_array_elements(station->'zoneIds') link
          WHERE jsonb_typeof(link) <> 'string' OR NOT EXISTS (
            SELECT 1 FROM jsonb_array_elements(plan->'zones') z WHERE z->'id'=link))
          OR jsonb_array_length(station->'zoneIds') <> (SELECT count(DISTINCT link) FROM jsonb_array_elements(station->'zoneIds') link)
        THEN RAISE EXCEPTION 'warehouse_options_invalid'; END IF;
      END IF;
    $check$ || check_anchor);
    EXECUTE replace(body,reach_anchor,reach_anchor || ' AND (NOT (station ? ''zoneIds'') OR (station->''zoneIds'') ? (z->>''id''))');
  END LOOP;
END $migration$;

-- A move keeps a prepared mixture if the same station can still deliver every
-- reserved dose. Refuse loss of a live reservation until the player releases it.
CREATE OR REPLACE FUNCTION public.kq_warehouse_live_programs(p_user UUID,p_layout JSONB,p_coverage JSONB,p_at TIMESTAMPTZ)
RETURNS SETOF public.kq_warehouse_irrigation_programs
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT p.* FROM public.kq_warehouse_irrigation_programs p
 WHERE p.user_id=p_user AND p.starts_at<=p_at AND p.expires_at>p_at
 AND EXISTS(SELECT 1 FROM jsonb_array_elements(p_layout->'stationPlacements') s
   WHERE s->>'id'=p.station_id AND s->>'code'='SIM-WATER-03')
 AND EXISTS(SELECT 1 FROM jsonb_array_elements(p_layout->'zones') z WHERE z->>'id'=p.zone_id AND z->'active'='true'::jsonb)
 AND (p_coverage->p.zone_id->>p.station_id)::int>=(p.quantities->>'WAREHOUSE-NUTRITION-BASE')::int;
$$;
CREATE OR REPLACE FUNCTION public.kq_warehouse_clear_moved_programs() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE coverage jsonb;
BEGIN
 IF NOT EXISTS(SELECT FROM public.kq_warehouse_irrigation_programs WHERE user_id=NEW.user_id) THEN RETURN NEW; END IF;
 coverage:=CASE WHEN NEW.state ? 'stationPlacements' THEN public.kq_warehouse_preparation_station_coverage(NEW.state) ELSE '{}'::jsonb END;
 IF EXISTS (SELECT FROM public.kq_warehouse_irrigation_programs p WHERE p.user_id=NEW.user_id AND p.expires_at>now()
   AND NOT EXISTS (SELECT FROM public.kq_warehouse_live_programs(NEW.user_id,NEW.state,coverage,now()) live
     WHERE live.station_id=p.station_id AND live.zone_id=p.zone_id))
 THEN RAISE EXCEPTION 'warehouse_station_program_in_use'; END IF;
 DELETE FROM public.kq_warehouse_irrigation_programs WHERE user_id=NEW.user_id AND expires_at<=now();
 RETURN NEW;
END $$;
COMMIT;
