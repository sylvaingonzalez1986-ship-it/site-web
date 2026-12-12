-- New reservations only. Do not repack existing lots, change methods or touch curing.
-- Rank the two-jar option immediately before a drum within STORAGE-GLASS.
-- The exact same preference must be used for future harvest admission.
DO $$
DECLARE
 actual TEXT := pg_get_functiondef('public.kq_storage_allocate(uuid,text,boolean)'::regprocedure);
 forecast TEXT := pg_get_functiondef('public.kq_warehouse_pending_shortage_units(uuid,jsonb,numeric)'::regprocedure);
 actual_anchor TEXT := $a$CASE WHEN (spec->>'capacityUnits')::INTEGER>=remaining THEN 0 ELSE 1 END,$a$;
 forecast_anchor TEXT := $a$CASE WHEN (public.kq_storage_container(i.key)->>'capacityUnits')::NUMERIC>=remaining THEN 0 ELSE 1 END,$a$;
BEGIN
 IF length(actual)-length(replace(actual,actual_anchor,''))<>length(actual_anchor)
   OR length(forecast)-length(replace(forecast,forecast_anchor,''))<>length(forecast_anchor)
 THEN RAISE EXCEPTION 'small_lot_allocator_anchor_changed'; END IF;
 EXECUTE replace(actual,actual_anchor,$a$CASE
      WHEN container_code='GLASS-1L' AND remaining>500 AND remaining<=1000 AND free>=2 THEN 1
      WHEN container_code='CURTEC-60L' AND remaining<=1000 THEN 2
      WHEN (spec->>'capacityUnits')::INTEGER>=remaining THEN 0 ELSE 3 END,$a$);
 EXECUTE replace(forecast,forecast_anchor,$a$CASE
      WHEN i.key='GLASS-1L' AND remaining>500 AND remaining<=1000 AND i.value::INTEGER>=2 AND budget>=1000 THEN 1
      WHEN i.key='CURTEC-60L' AND remaining<=1000 THEN 2
      WHEN (public.kq_storage_container(i.key)->>'capacityUnits')::NUMERIC>=remaining THEN 0 ELSE 3 END,$a$);
END $$;
