BEGIN;
SET LOCAL lock_timeout='5s';

-- Fictional conversion into the existing nitrogen account, not measured N.
-- Preserve old transformed litter as history: first confirmed checkpoint
-- enrolls a preexisting bed without awarding anything retroactively.
CREATE TABLE public.kq_bed_companion_nitrogen (
 user_id uuid NOT NULL, zone_id text NOT NULL,
 remainder int NOT NULL DEFAULT 0 CHECK(remainder>=0),
 credited bigint NOT NULL DEFAULT 0 CHECK(credited>=0),
 PRIMARY KEY(user_id,zone_id),
 FOREIGN KEY(user_id,zone_id) REFERENCES public.kq_living_beds(user_id,zone_id) ON DELETE CASCADE
);
ALTER TABLE public.kq_bed_companion_nitrogen ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_bed_companion_nitrogen FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.kq_bed_companion_nitrogen_checkpoint() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 processed_before bigint:=coalesce((OLD.companion_state->>'processed')::bigint,0);
 processed_after bigint:=coalesce((NEW.companion_state->>'processed')::bigint,0);
 carried int; available_units bigint; credit bigint; divisor int:=12*greatest(1,NEW.area);
BEGIN
 IF NEW.companion_state IS NOT DISTINCT FROM OLD.companion_state OR NEW.companion_state IS NULL THEN RETURN NEW; END IF;
 INSERT INTO public.kq_bed_companion_nitrogen(user_id,zone_id) VALUES(NEW.user_id,NEW.zone_id) ON CONFLICT DO NOTHING;
 IF FOUND OR processed_after<=processed_before THEN RETURN NEW; END IF;
 SELECT n.remainder INTO STRICT carried FROM public.kq_bed_companion_nitrogen n
  WHERE n.user_id=NEW.user_id AND n.zone_id=NEW.zone_id FOR UPDATE;
 available_units:=carried+processed_after-processed_before;
 credit:=available_units/divisor;
 NEW.nitrogen_sealed:=NEW.nitrogen_sealed+credit;
 UPDATE public.kq_bed_companion_nitrogen SET credited=credited+credit,remainder=mod(available_units,divisor)::int
  WHERE user_id=NEW.user_id AND zone_id=NEW.zone_id;
 RETURN NEW;
END $$;
-- Runs after companion projection and mulch settlement; one account and
-- one eligible reserve substitution, not an extra bonus at crop release.
CREATE TRIGGER z_kq_bed_companion_nitrogen_checkpoint
 BEFORE UPDATE OF companion_state,active_run,mix,covered,mulch_code,mulch_since,mulch_until ON public.kq_living_beds
 FOR EACH ROW EXECUTE FUNCTION public.kq_bed_companion_nitrogen_checkpoint();
REVOKE ALL ON FUNCTION public.kq_bed_companion_nitrogen_checkpoint() FROM PUBLIC,anon,authenticated,service_role;

DO $apply$
DECLARE body text; needle text:=$s$jsonb_build_object('fresh',state->'fresh','processed',state->'processed')$s$;
BEGIN
 body:=replace(pg_get_functiondef('public.kq_living_bed_snapshot(uuid)'::regprocedure),E'\r\n',E'\n');
 IF length(body)-length(replace(body,needle,''))<>length(needle)
  THEN RAISE EXCEPTION 'kq_companion_nitrogen_snapshot_drift'; END IF;
 EXECUTE replace(body,needle,$s$jsonb_build_object('fresh',state->'fresh','processed',state->'processed',
   'nitrogenCredited',coalesce((SELECT n.credited FROM public.kq_bed_companion_nitrogen n
    WHERE n.user_id=b.user_id AND n.zone_id=b.zone_id),0))$s$);

 -- Capture the companion evolution before the resting-habitat cursor
 -- advances; otherwise a refill hides the six-hour samples just replayed.
 body:=replace(pg_get_functiondef('public.kq_medium_before_arthropod_reseed(uuid,uuid,jsonb)'::regprocedure),E'\r\n',E'\n');
 needle:='PERFORM public.kq_bed_rest_checkpoint(b,at_time);';
 IF length(body)-length(replace(body,needle,''))<>length(needle)
  THEN RAISE EXCEPTION 'kq_companion_nitrogen_rest_checkpoint_drift'; END IF;
 EXECUTE replace(body,needle,$s$IF b.companion_state IS NOT NULL THEN
  UPDATE public.kq_living_beds SET companion_state=public.kq_bed_checkpoint_root_water(p_user_id,z,
   public.kq_bed_companion_project(b.companion_state,at_time,b),at_time)
   WHERE user_id=p_user_id AND zone_id=z;
 END IF;
 PERFORM public.kq_bed_rest_checkpoint(b,at_time);$s$);
END $apply$;
COMMIT;
