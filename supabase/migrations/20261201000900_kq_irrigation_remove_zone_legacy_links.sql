BEGIN;

DO $$
DECLARE
 body text;
 old_comparison text:=$old$IF p_next_state-'stationService'-'airService'-'zones'-'equipment'-'optionInventory' IS DISTINCT FROM p_previous_state-'stationService'-'airService'-'zones'-'equipment'-'optionInventory'
  OR jsonb_array_length$old$;
 after_zone_check text:='PERFORM public.kq_warehouse_validate_busy_zones(p_user_id,p_previous_state,p_next_state);';
 comparison text:=$new$
 IF p_next_state-'stationService'-'airService'-'zones'-'equipment'-'optionInventory'-'stationPlacements'
  IS DISTINCT FROM p_previous_state-'stationService'-'airService'-'zones'-'equipment'-'optionInventory'-'stationPlacements'
  OR p_next_state->'stationPlacements' IS DISTINCT FROM (CASE
   WHEN jsonb_typeof(p_previous_state->'stationPlacements')='array' THEN (
    SELECT COALESCE(jsonb_agg(CASE
     WHEN station->>'code'='SIM-WATER-03' AND jsonb_typeof(station->'zoneIds')='array'
      AND (station->'zoneIds') ? (removed_zone->>'id')
     THEN jsonb_set(station,'{zoneIds}',(
      SELECT COALESCE(jsonb_agg(link ORDER BY link_ord),'[]'::jsonb)
      FROM jsonb_array_elements(station->'zoneIds') WITH ORDINALITY AS links(link,link_ord)
      WHERE link IS DISTINCT FROM to_jsonb(removed_zone->>'id')
     ))
     ELSE station END ORDER BY station_ord),'[]'::jsonb)
    FROM jsonb_array_elements(p_previous_state->'stationPlacements') WITH ORDINALITY AS placements(station,station_ord)
   )
   ELSE p_previous_state->'stationPlacements' END)
 THEN RAISE EXCEPTION 'warehouse_invalid_request'; END IF;
 $new$;
BEGIN
 -- Prior releases may wrap the public RPC. Patch the function that actually
 -- enforces this comparison, as the station-service migration does.
 old_comparison:=replace(old_comparison,chr(13),'');
 SELECT replace(pg_get_functiondef(p.oid),chr(13),'') INTO STRICT body
 FROM pg_proc p WHERE p.pronamespace='public'::regnamespace
  AND strpos(replace(p.prosrc,chr(13),''),old_comparison)>0
  AND strpos(p.prosrc,after_zone_check)>0;
 IF strpos(body,old_comparison)=0 OR strpos(body,after_zone_check)=0
 THEN RAISE EXCEPTION 'warehouse_remove_irrigation_anchor_changed'; END IF;
 body:=replace(body,old_comparison,'IF jsonb_array_length');
 EXECUTE replace(body,after_zone_check,comparison||after_zone_check);
END $$;

COMMIT;
