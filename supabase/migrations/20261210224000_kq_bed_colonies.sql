BEGIN;

-- Abstract game activity points per bed; they are not specimen counts,
-- real densities, or a yield multiplier. Historical flags remain inventory.
CREATE FUNCTION public.kq_bed_colony_day(p_at timestamptz) RETURNS int
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT floor(public.kq_game_elapsed_seconds('2026-01-01 00:00:00+00',p_at,public.rpc_kq_game_clock_cutover())/86400)::int;
$$;
ALTER TABLE public.kq_living_beds
 ADD COLUMN colony_day int,
 ADD COLUMN worm_points smallint NOT NULL DEFAULT 0 CHECK(worm_points BETWEEN 0 AND 12),
 ADD COLUMN spring_points smallint NOT NULL DEFAULT 0 CHECK(spring_points BETWEEN 0 AND 12);
UPDATE public.kq_living_beds SET colony_day=public.kq_bed_colony_day(statement_timestamp()),
 worm_points=CASE WHEN worms THEN 3 ELSE 0 END,
 spring_points=CASE WHEN springtails THEN 3 ELSE 0 END;
ALTER TABLE public.kq_living_beds ALTER COLUMN colony_day SET NOT NULL,
 ALTER COLUMN colony_day SET DEFAULT public.kq_bed_colony_day(statement_timestamp());

CREATE FUNCTION public.kq_bed_colony_move(p_points int,p_capacity int,p_days int) RETURNS int
LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 SELECT CASE WHEN p_points=0 THEN 0
 WHEN p_points>p_capacity THEN greatest(p_capacity,p_points-greatest(0,p_days))
 ELSE least(p_capacity,p_points+greatest(0,p_days)) END;
$$;
CREATE FUNCTION public.kq_bed_colony_band(p_points int,p_capacity int) RETURNS text
LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 SELECT CASE WHEN p_points=0 THEN 'absent' WHEN p_points>p_capacity THEN 'excess'
 WHEN p_points<3 THEN 'low' ELSE 'steady' END;
$$;
CREATE FUNCTION public.kq_bed_colony_state(b public.kq_living_beds,p_day int) RETURNS jsonb
LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 WITH cap AS (SELECT
   CASE WHEN public.kq_living_bed_worm_habitat(b.covered,b.mix) THEN 2+least(4,b.residue_units) ELSE 1 END AS w,
   CASE WHEN b.covered THEN 2+least(4,b.residue_units) ELSE 1 END AS s
 ), points AS (SELECT cap.*,
   public.kq_bed_colony_move(b.worm_points,w,greatest(0,p_day-b.colony_day)) AS wp,
   public.kq_bed_colony_move(b.spring_points,s,greatest(0,p_day-b.colony_day)) AS sp
   FROM cap)
 SELECT jsonb_build_object('worms',jsonb_build_object('points',wp,'capacity',w,'status',public.kq_bed_colony_band(wp,w)),
  'springtails',jsonb_build_object('points',sp,'capacity',s,'status',public.kq_bed_colony_band(sp,s)),
  'recycleSteady',wp BETWEEN 3 AND w,'fastCompost',sp BETWEEN 3 AND s,
  'canRelocate',wp>w OR sp>s) FROM points;
$$;

-- Checkpoint the old habitat first. Read-only projections never advance the
-- stored day; an exact receipt retry never makes it to this trigger.
CREATE FUNCTION public.kq_bed_colony_checkpoint() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE projected jsonb; today int:=public.kq_bed_colony_day(statement_timestamp());
BEGIN
 IF TG_OP='INSERT' THEN
  NEW.worm_points:=CASE WHEN NEW.worms THEN 3 ELSE 0 END;
  NEW.spring_points:=CASE WHEN NEW.springtails THEN 3 ELSE 0 END;
  RETURN NEW;
 END IF;
 FOR projected IN SELECT public.kq_bed_colony_state(OLD,today) LOOP
  IF NEW.worms IS DISTINCT FROM OLD.worms THEN NEW.worm_points:=CASE WHEN NEW.worms THEN 3 ELSE 0 END;
  ELSIF NEW.worm_points IS NOT DISTINCT FROM OLD.worm_points THEN NEW.worm_points:=(projected#>>'{worms,points}')::int; END IF;
  IF NEW.springtails IS DISTINCT FROM OLD.springtails THEN NEW.spring_points:=CASE WHEN NEW.springtails THEN 3 ELSE 0 END;
  ELSIF NEW.spring_points IS NOT DISTINCT FROM OLD.spring_points THEN NEW.spring_points:=(projected#>>'{springtails,points}')::int; END IF;
 END LOOP;
 NEW.colony_day:=greatest(OLD.colony_day,today);
 RETURN NEW;
END $$;
CREATE TRIGGER kq_bed_colony_checkpoint BEFORE INSERT OR UPDATE ON public.kq_living_beds
 FOR EACH ROW EXECUTE FUNCTION public.kq_bed_colony_checkpoint();

-- Extend the current snapshot and two settlement decisions without rewriting
-- the receipts or replaying existing inputs. Abort if their pinned shape changed.
DO $apply$
DECLARE body text; anchor text; replacement text;
BEGIN
 body:=pg_get_functiondef('public.kq_living_bed_snapshot(uuid)'::regprocedure);
 anchor:=$a$'wormHabitatReady',public.kq_living_bed_worm_habitat(b.covered,b.mix),$a$;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_bed_colony_snapshot_anchor'; END IF;
 EXECUTE replace(body,anchor,anchor||$a$'colonies',public.kq_bed_colony_state(b,public.kq_bed_colony_day(statement_timestamp())),$a$);

 body:=pg_get_functiondef('public.kq_medium_before_bed_blends(uuid,uuid,jsonb)'::regprocedure);
 anchor:=$a$CASE WHEN b.covered AND b.springtails THEN 43200 ELSE 86400 END$a$;
 replacement:=$a$CASE WHEN public.kq_bed_colony_state(b,public.kq_bed_colony_day(statement_timestamp()))->>'fastCompost'='true'
                  THEN 43200 ELSE 86400 END$a$;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_bed_colony_feed_anchor'; END IF;
 body:=replace(body,anchor,replacement);
 anchor:=$a$IF b.care_due OR NOT b.worms OR NOT public.kq_living_bed_worm_habitat(b.covered,b.mix)$a$;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_bed_colony_recycle_anchor'; END IF;
 EXECUTE replace(body,anchor,anchor||$a$
      OR public.kq_bed_colony_state(b,public.kq_bed_colony_day(statement_timestamp()))->>'recycleSteady'<>'true'$a$);
END $apply$;

-- Reuse the same account lock, receipts, revision and daily work ledger.
-- This is an actual relief action at the bed: nothing is added to inventory.
ALTER FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) RENAME TO kq_medium_before_colonies;
CREATE FUNCTION public.rpc_kq_medium(p_user_id uuid,p_request_key uuid,p_command jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE b public.kq_living_beds%rowtype; original jsonb; colonies jsonb; zid text:=p_command->>'zoneId';
BEGIN
 IF p_command->>'action' IS DISTINCT FROM 'bed-relocate-fauna' THEN
  RETURN public.kq_medium_before_colonies(p_user_id,p_request_key,p_command);
 END IF;
 IF p_user_id IS NULL OR p_request_key IS NULL OR zid IS NULL OR length(zid) NOT BETWEEN 1 AND 80
  THEN RAISE EXCEPTION 'kq_medium_invalid'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 SELECT command INTO original FROM public.kq_medium_receipts WHERE user_id=p_user_id AND request_key=p_request_key;
 IF FOUND THEN
  IF original IS DISTINCT FROM p_command THEN RAISE EXCEPTION 'kq_medium_replay'; END IF;
  RETURN public.kq_medium_before_colonies(p_user_id,NULL,NULL);
 END IF;
 SELECT * INTO b FROM public.kq_living_beds WHERE user_id=p_user_id AND zone_id=zid FOR UPDATE;
 IF NOT FOUND OR p_command->'expectedRevision' IS DISTINCT FROM to_jsonb(b.revision)
  THEN RAISE EXCEPTION 'kq_bed_plan_changed'; END IF;
 IF NOT EXISTS(SELECT FROM public.kq_warehouse_layouts w WHERE w.user_id=p_user_id AND public.kq_living_bed_installed(w.state,zid,b.area))
  THEN RAISE EXCEPTION 'kq_bed_unavailable'; END IF;
 colonies:=public.kq_bed_colony_state(b,public.kq_bed_colony_day(statement_timestamp()));
 IF colonies->>'canRelocate'<>'true' THEN RAISE EXCEPTION 'kq_bed_no_colony_excess'; END IF;
 PERFORM public.kq_player_work_charge(p_user_id,.5);
 UPDATE public.kq_living_beds SET
   worm_points=least((colonies#>>'{worms,points}')::int,(colonies#>>'{worms,capacity}')::int),
   spring_points=least((colonies#>>'{springtails,points}')::int,(colonies#>>'{springtails,capacity}')::int),
   revision=revision+1 WHERE user_id=p_user_id AND zone_id=zid;
 INSERT INTO public.kq_medium_receipts VALUES(p_user_id,p_request_key,p_command);
 RETURN public.kq_medium_before_colonies(p_user_id,NULL,NULL);
END $$;

REVOKE ALL ON FUNCTION public.kq_bed_colony_day(timestamptz), public.kq_bed_colony_move(int,int,int),
 public.kq_bed_colony_band(int,int), public.kq_bed_colony_state(public.kq_living_beds,int),
 public.kq_bed_colony_checkpoint(),public.kq_medium_before_colonies(uuid,uuid,jsonb),public.rpc_kq_medium(uuid,uuid,jsonb)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
