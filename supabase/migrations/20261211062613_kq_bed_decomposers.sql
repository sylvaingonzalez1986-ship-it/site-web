BEGIN;

-- Same physical bed and colony day. The new index starts at zero on saved beds.
ALTER TABLE public.kq_living_beds
 ADD COLUMN woodlouse_points smallint NOT NULL DEFAULT 0 CHECK(woodlouse_points BETWEEN 0 AND 12),
 ADD COLUMN mulch_breakdown_until timestamptz,
 ADD COLUMN mulch_breakdown_mode text CHECK(mulch_breakdown_mode IN ('fungi','both')),
 ADD CONSTRAINT kq_bed_breakdown_layer CHECK(
 (mulch_breakdown_until IS NULL AND mulch_breakdown_mode IS NULL)
 OR (mulch_breakdown_until IS NOT NULL AND mulch_breakdown_mode IS NOT NULL AND
 mulch_code IN ('residues','leaves','straw','chips') AND mulch_since IS NOT NULL
 AND mulch_until IS NOT NULL AND mulch_breakdown_until>mulch_since AND mulch_breakdown_until<=mulch_until));

CREATE FUNCTION public.kq_bed_woodlouse_capacity(b public.kq_living_beds) RETURNS int
LANGUAGE sql STABLE STRICT SET search_path='' AS $$
 SELECT CASE
  WHEN b.mulch_code='residues' OR (b.mulch_code IS NULL AND b.covered)
   THEN CASE WHEN b.residue_units>0 THEN 2+least(b.residue_units,4) ELSE 1 END
  WHEN b.mulch_code IN ('leaves','straw','chips')
   THEN 2+(SELECT food FROM public.kq_bed_mulch_options() WHERE code=b.mulch_code)
  ELSE 1 END
$$;

CREATE FUNCTION public.kq_bed_woodlouse_state(b public.kq_living_beds,p_day int) RETURNS jsonb
LANGUAGE sql STABLE STRICT SET search_path='' AS $$
 WITH habitat AS (
  SELECT public.kq_bed_woodlouse_capacity(b) AS cap,
   least(p_day,coalesce(public.kq_bed_colony_day(b.mulch_until),p_day)) AS change_day
 ), points AS (
  SELECT CASE WHEN change_day<p_day THEN 1 ELSE cap END AS capacity,
   public.kq_bed_colony_move(
    public.kq_bed_colony_move(b.woodlouse_points,cap,greatest(0,change_day-b.colony_day)),
    CASE WHEN change_day<p_day THEN 1 ELSE cap END,
    greatest(0,p_day-greatest(change_day,b.colony_day))) AS value
  FROM habitat
 )
 SELECT jsonb_build_object('points',value,'capacity',capacity,'status',public.kq_bed_colony_band(value,capacity))
 FROM points
$$;

-- The existing mulch projection still returns exactly the same total matter.
-- The forecast for a new cover is frozen when laid, separately from water protection.
CREATE OR REPLACE FUNCTION public.kq_bed_mulch_matter(b public.kq_living_beds,p_at timestamptz) RETURNS int
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT least(4,b.mulch_matter+coalesce((SELECT least(m.matter,greatest(0,floor(
   m.matter*extract(epoch FROM p_at-b.mulch_since)/
      extract(epoch FROM coalesce(b.mulch_breakdown_until,b.mulch_until)-b.mulch_since))::int))
   FROM public.kq_bed_mulch_options() m WHERE m.code=b.mulch_code),0))
$$;

CREATE FUNCTION public.kq_bed_breakdown_on_cover() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE duration int; with_woodlice boolean;
BEGIN
 IF TG_OP='UPDATE' AND NEW.mulch_code IS NOT DISTINCT FROM OLD.mulch_code
  AND NEW.mulch_since IS NOT DISTINCT FROM OLD.mulch_since THEN
   IF NEW.mulch_code IS NOT NULL AND NEW.mulch_breakdown_until>NEW.mulch_until THEN
    NEW.mulch_breakdown_until:=NEW.mulch_until;
   END IF;
   RETURN NEW;
 END IF;
 NEW.mulch_breakdown_until:=NULL;NEW.mulch_breakdown_mode:=NULL;
 IF NEW.mulch_code IN ('residues','leaves','straw','chips') THEN
  -- Game balance only. No faster drying, free reserve or yield boost.
  with_woodlice:=NEW.woodlouse_points BETWEEN 3 AND public.kq_bed_woodlouse_capacity(NEW);
  duration:=floor(public.kq_game_elapsed_seconds(NEW.mulch_since,NEW.mulch_until,public.rpc_kq_game_clock_cutover())*
    CASE WHEN with_woodlice THEN .60 ELSE .80 END);
  IF duration>0 THEN
   NEW.mulch_breakdown_until:=least(NEW.mulch_until,public.kq_game_elapsed_deadline(
    NEW.mulch_since,duration,public.rpc_kq_game_clock_cutover()));
   NEW.mulch_breakdown_mode:=CASE WHEN with_woodlice THEN 'both' ELSE 'fungi' END;
  END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_zzz_bed_breakdown BEFORE INSERT OR UPDATE OF mulch_code,mulch_since,mulch_until ON public.kq_living_beds
 FOR EACH ROW EXECUTE FUNCTION public.kq_bed_breakdown_on_cover();

DO $extend$
DECLARE body text; anchor text;
BEGIN
 body:=pg_get_functiondef('public.kq_bed_colony_state(public.kq_living_beds,int)'::regprocedure);
 anchor:=$a$'canRelocate',wp>wcap OR sp>scap$a$;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_decomposers_colony_drift'; END IF;
 EXECUTE replace(body,anchor,$b$'woodlice',public.kq_bed_woodlouse_state(b,p_day),
  'canRelocate',wp>wcap OR sp>scap OR public.kq_bed_woodlouse_state(b,p_day)->>'status'='excess'$b$);

 body:=pg_get_functiondef('public.kq_bed_colony_checkpoint()'::regprocedure);
 anchor:=$a$ELSIF NEW.spring_points IS NOT DISTINCT FROM OLD.spring_points THEN NEW.spring_points:=(projected#>>'{springtails,points}')::int; END IF;$a$;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_decomposers_checkpoint_drift'; END IF;
 EXECUTE replace(body,anchor,anchor||$b$
  IF NEW.woodlouse_points IS NOT DISTINCT FROM OLD.woodlouse_points THEN
   NEW.woodlouse_points:=(projected#>>'{woodlice,points}')::int; END IF;$b$);

 body:=pg_get_functiondef('public.kq_medium_before_mulch(uuid,uuid,jsonb)'::regprocedure);
 anchor:=$a$spring_points=least((colonies#>>'{springtails,points}')::int,(colonies#>>'{springtails,capacity}')::int),$a$;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_decomposers_relocate_drift'; END IF;
 EXECUTE replace(body,anchor,anchor||$b$
   woodlouse_points=least((colonies#>>'{woodlice,points}')::int,(colonies#>>'{woodlice,capacity}')::int),$b$);
END $extend$;

CREATE OR REPLACE FUNCTION public.kq_bed_colony_benefits(b public.kq_living_beds,p_at timestamptz) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT c.state||CASE WHEN h.summary IS NULL THEN '{}'::jsonb
  ELSE jsonb_build_object('habitat',h.summary,
   'recycleSteady',c.state->>'recycleSteady'='true' AND h.summary->>'pressure'='none',
   'fastCompost',c.state->>'fastCompost'='true' AND h.summary->>'pressure'='none') END||
 jsonb_build_object('decomposers',jsonb_build_object(
   'fungi',CASE WHEN NOT live.organic THEN 'absent'
    WHEN h.summary->>'active'='true' AND h.summary->>'pressure'<>'none' THEN 'slowed'
    WHEN b.mulch_since IS NOT NULL AND p_at<public.kq_game_elapsed_deadline(b.mulch_since,172800,public.rpc_kq_game_clock_cutover()) THEN 'forming'
    ELSE 'active' END,
   'canIntroduce',live.organic AND b.active_run IS NULL AND NOT b.care_due AND b.woodlouse_points=0,
   'breakdownUntil',b.mulch_breakdown_until,'breakdownMode',b.mulch_breakdown_mode))
 FROM (SELECT public.kq_bed_habitat_summary(b,p_at) summary) h
 CROSS JOIN (SELECT public.kq_bed_colony_state(b,public.kq_bed_colony_day(p_at)) state) c
 CROSS JOIN (SELECT public.kq_bed_woodlouse_capacity(b)>=3 AND public.kq_bed_mulch_covered(b,p_at) AS organic) live
$$;

ALTER FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) RENAME TO kq_medium_before_decomposers;
CREATE FUNCTION public.rpc_kq_medium(p_user_id uuid,p_request_key uuid,p_command jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE b public.kq_living_beds%rowtype; original jsonb; z text:=p_command->>'zoneId';
BEGIN
 IF p_command->>'action' IS DISTINCT FROM 'bed-woodlice' THEN
  RETURN public.kq_medium_before_decomposers(p_user_id,p_request_key,p_command);
 END IF;
 IF p_user_id IS NULL OR p_request_key IS NULL OR z IS NULL OR length(z) NOT BETWEEN 1 AND 80
  THEN RAISE EXCEPTION 'kq_medium_invalid'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 SELECT command INTO original FROM public.kq_medium_receipts WHERE user_id=p_user_id AND request_key=p_request_key;
 IF FOUND THEN
  IF original IS DISTINCT FROM p_command THEN RAISE EXCEPTION 'kq_medium_replay'; END IF;
  RETURN public.kq_medium_before_decomposers(p_user_id,NULL,NULL);
 END IF;
 SELECT * INTO b FROM public.kq_living_beds WHERE user_id=p_user_id AND zone_id=z FOR UPDATE;
 IF NOT FOUND OR p_command->'expectedRevision' IS DISTINCT FROM to_jsonb(b.revision)
  THEN RAISE EXCEPTION 'kq_bed_plan_changed'; END IF;
 IF NOT EXISTS(SELECT FROM public.kq_warehouse_layouts w WHERE w.user_id=p_user_id AND public.kq_living_bed_installed(w.state,z,b.area))
  THEN RAISE EXCEPTION 'kq_bed_unavailable'; END IF;
 IF public.kq_bed_colony_benefits(b,statement_timestamp())#>>'{decomposers,canIntroduce}' IS DISTINCT FROM 'true'
  THEN RAISE EXCEPTION 'kq_bed_woodlouse_habitat'; END IF;
 PERFORM public.kq_player_work_charge(p_user_id,.5);
 UPDATE public.kq_living_beds SET woodlouse_points=3,revision=revision+1 WHERE user_id=p_user_id AND zone_id=z;
 INSERT INTO public.kq_medium_receipts VALUES(p_user_id,p_request_key,p_command);
 RETURN public.kq_medium_before_decomposers(p_user_id,NULL,NULL);
END $$;

REVOKE ALL ON FUNCTION public.kq_bed_woodlouse_capacity(public.kq_living_beds),
 public.kq_bed_woodlouse_state(public.kq_living_beds,int),public.kq_bed_breakdown_on_cover(),
 public.kq_medium_before_decomposers(uuid,uuid,jsonb),public.rpc_kq_medium(uuid,uuid,jsonb)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
