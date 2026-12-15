BEGIN;
SET LOCAL lock_timeout='5s';

-- Existing v1 commitments remain establishment-only. V2 enrolls future
-- plantings only, with one additional, non-overlapping established segment.
ALTER TABLE public.kq_bed_root_water_windows
 ADD COLUMN phase smallint NOT NULL DEFAULT 1 CHECK(phase IN (1,2)),
 DROP CONSTRAINT kq_bed_root_water_windows_pkey,
 ADD PRIMARY KEY(user_id,zone_id,plant_id,phase);

CREATE FUNCTION public.kq_bed_checkpoint_root_water(p_user uuid,p_zone text,p_state jsonb,p_at timestamptz)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SET search_path='' AS $$
BEGIN
 IF p_at IS NOT NULL AND p_state IS NOT NULL THEN
  UPDATE public.kq_bed_root_water_windows w SET ends_at=greatest(w.starts_at,p_at)
   WHERE w.user_id=p_user AND w.zone_id=p_zone AND w.ends_at>greatest(w.starts_at,p_at)
   AND EXISTS(SELECT FROM jsonb_array_elements(p_state->'plants') a
    WHERE a->>'id'=w.plant_id::text AND a->>'stage'='senescent');
 END IF;
 RETURN p_state;
END $$;
REVOKE ALL ON FUNCTION public.kq_bed_checkpoint_root_water(uuid,text,jsonb,timestamptz)
 FROM PUBLIC,anon,authenticated,service_role;

DO $apply$
DECLARE body text; needle text; replacement text;
BEGIN
 body:=replace(pg_get_functiondef('public.rpc_kq_medium(uuid,uuid,jsonb)'::regprocedure),E'\r\n',E'\n');
 needle:=$s$IF action='bed-companion-plant' AND container='bed' THEN
  INSERT INTO public.kq_bed_root_water_windows VALUES(p_user_id,z,p_request_key,at_time,
   public.kq_game_elapsed_deadline(at_time,12*14400::numeric,public.rpc_kq_game_clock_cutover()),
   (cfg->>'waterUse')::numeric/(2*greatest(1,b.area)));$s$;
 replacement:=$s$PERFORM public.kq_bed_checkpoint_root_water(p_user_id,z,state,at_time);
 IF action='bed-companion-plant' AND container='bed' THEN
  INSERT INTO public.kq_bed_root_water_windows(user_id,zone_id,plant_id,phase,starts_at,ends_at,demand_per_day)
  SELECT p_user_id,z,p_request_key,phase,
   public.kq_game_elapsed_deadline(at_time,days_from*14400::numeric,public.rpc_kq_game_clock_cutover()),
   public.kq_game_elapsed_deadline(at_time,days_to*14400::numeric,public.rpc_kq_game_clock_cutover()),
   (cfg->>'waterUse')::numeric/(denominator*greatest(1,b.area))
  FROM (VALUES (1,0,12,2),(2,12,(cfg->>'maxAge')::int+1,4)) f(phase,days_from,days_to,denominator);$s$;
 IF length(body)-length(replace(body,needle,''))<>length(needle)
  THEN RAISE EXCEPTION 'kq_root_lifecycle_command_drift'; END IF;
 EXECUTE replace(body,needle,replacement);

 body:=replace(pg_get_functiondef('public.kq_bed_companion_checkpoint()'::regprocedure),E'\r\n',E'\n');
 needle:='NEW.companion_state:=public.kq_bed_companion_project(OLD.companion_state,clock_timestamp(),OLD);';
 replacement:=$s$at_time:=clock_timestamp();
   NEW.companion_state:=public.kq_bed_checkpoint_root_water(OLD.user_id,OLD.zone_id,
    public.kq_bed_companion_project(OLD.companion_state,at_time,OLD),at_time);$s$;
 IF length(body)-length(replace(body,needle,''))<>length(needle)
  THEN RAISE EXCEPTION 'kq_root_lifecycle_bed_checkpoint_drift'; END IF;
 body:=replace(body,needle,replacement);
 needle:='SET companion_state=public.kq_bed_companion_project(b.companion_state,at_time,b)';
 replacement:=$s$SET companion_state=public.kq_bed_checkpoint_root_water(b.user_id,b.zone_id,
   public.kq_bed_companion_project(b.companion_state,at_time,b),at_time)$s$;
 IF length(body)-length(replace(body,needle,''))<>length(needle)
  THEN RAISE EXCEPTION 'kq_root_lifecycle_water_checkpoint_drift'; END IF;
 EXECUTE replace(body,needle,replacement);
END $apply$;
COMMIT;
