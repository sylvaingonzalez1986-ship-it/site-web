BEGIN;
SET LOCAL lock_timeout='5s';

-- A coordinate only changes placement, never the number of slots, price,
-- root depth rule or receipt. Unpositioned legacy plants keep their anchors.
DO $apply$
DECLARE body text; needle text; replacement text;
BEGIN
 body:=replace(pg_get_functiondef('public.rpc_kq_medium(uuid,uuid,jsonb)'::regprocedure),E'\r\n',E'\n');
 needle:=$s$IF action='bed-companion-plant' THEN
  IF EXISTS(SELECT FROM jsonb_array_elements(plants) p WHERE (p->>'position')::int=pos) THEN RAISE EXCEPTION 'kq_bed_companion_slot'; END IF;$s$;
 replacement:=$s$IF action='bed-companion-plant' THEN
  IF p_command ? 'placement' AND
   (jsonb_typeof(p_command->'placement') IS DISTINCT FROM 'object'
    OR jsonb_typeof(p_command#>'{placement,x}') IS DISTINCT FROM 'number'
    OR jsonb_typeof(p_command#>'{placement,layer}') IS DISTINCT FROM 'number'
    OR NOT CASE WHEN (p_command#>>'{placement,x}') ~ '^[0-9]{2,3}$' THEN (p_command#>>'{placement,x}')::int BETWEEN 60 AND 940 ELSE false END
    OR p_command#>>'{placement,layer}' IS DISTINCT FROM '0') THEN
   RAISE EXCEPTION 'kq_bed_companion_placement';
  END IF;
  IF EXISTS(SELECT FROM jsonb_array_elements(plants) p WHERE (p->>'position')::int=pos OR
   abs(coalesce((p#>>'{placement,x}')::int,(ARRAY[115,300,700,885])[(p->>'position')::int+1]) -
       coalesce((p_command#>>'{placement,x}')::int,(ARRAY[115,300,700,885])[pos+1]))<84)
  THEN RAISE EXCEPTION 'kq_bed_companion_slot'; END IF;$s$;
 IF length(body)-length(replace(body,needle,''))<>length(needle)
  THEN RAISE EXCEPTION 'kq_bed_companion_position_drift'; END IF;
 body:=replace(body,needle,replacement);
 needle:=$s$'plantedAt',at_time));$s$;
 IF length(body)-length(replace(body,needle,''))<>length(needle)
  THEN RAISE EXCEPTION 'kq_bed_companion_position_snapshot_drift'; END IF;
 EXECUTE replace(body,needle,$s$'plantedAt',at_time)
   ||CASE WHEN p_command ? 'placement' THEN jsonb_build_object('placement',p_command->'placement') ELSE '{}'::jsonb END);$s$);
END $apply$;
COMMIT;
