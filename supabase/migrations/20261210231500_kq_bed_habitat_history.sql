BEGIN;
-- A checkpoint per bed, not a second irrigation engine or a sensor log.
CREATE TABLE public.kq_bed_habitat_history(
 user_id uuid NOT NULL, zone_id text NOT NULL, run_id uuid NOT NULL,
 since timestamptz NOT NULL, slot integer NOT NULL DEFAULT 0 CHECK(slot>=0),
 dry smallint NOT NULL DEFAULT 0 CHECK(dry BETWEEN 0 AND 4),
 air smallint NOT NULL DEFAULT 0 CHECK(air BETWEEN 0 AND 4),
 balanced smallint NOT NULL DEFAULT 0 CHECK(balanced BETWEEN 0 AND 2),
 pressure text NOT NULL DEFAULT 'none' CHECK(pressure IN ('none','dry','air')),
 water_last int, air_last int, closed_at timestamptz,
 PRIMARY KEY(user_id,zone_id),
 FOREIGN KEY(user_id,zone_id) REFERENCES public.kq_living_beds(user_id,zone_id) ON DELETE CASCADE
);
ALTER TABLE public.kq_bed_habitat_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_bed_habitat_history FROM PUBLIC,anon,authenticated,service_role;

-- Start at deployment for existing active beds: earlier irrigation is unknown.
INSERT INTO public.kq_bed_habitat_history(user_id,zone_id,run_id,since)
SELECT b.user_id,b.zone_id,r.id,statement_timestamp()
FROM public.kq_living_beds b JOIN public.kq_runs r ON r.id=b.active_run
WHERE r.status='active' AND r.campaign_id IS NULL AND NOT coalesce(
 (r.state->>'cultureDead')::boolean OR r.state->>'phase'='complete' OR (r.state->>'stageIndex')::int>=5
 OR ((r.state->>'stageIndex')::int=4 AND r.state->>'phase'='resolved'),false);

CREATE FUNCTION public.kq_bed_habitat_water(r public.kq_runs,p_at timestamptz)
RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT public.kq_olla_water(r.warehouse_water_percent,coalesce(r.warehouse_water_at,r.started_at),
   coalesce((r.state->>'stageIndex')::int,0),p_at,r.state,r.warehouse_zone_id,
   round(r.warehouse_medium_rate_percent*r.warehouse_pot_rate_percent/100.0)::int,
   r.warehouse_olla_start,r.warehouse_olla_end,r.warehouse_olla_ml,r.warehouse_olla_area)
$$;

-- These thresholds are fictional. Structure is not RH; the water curve
-- discounts free-air space only as the simulated substrate gets wetter.
CREATE FUNCTION public.kq_bed_habitat_air(p_structure int,p_water numeric)
RETURNS int LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 SELECT greatest(0,least(100,p_structure-round(greatest(0,p_water-65)*1.5)::int))
$$;

CREATE FUNCTION public.kq_bed_habitat_project(h public.kq_bed_habitat_history,r public.kq_runs,p_structure int,p_until timestamptz)
RETURNS public.kq_bed_habitat_history LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE cut timestamptz:=public.rpc_kq_game_clock_cutover(); terminal int; i int; sample_at timestamptz; water numeric; air_index int;
BEGIN
 IF h.run_id IS DISTINCT FROM r.id OR h.closed_at IS NOT NULL OR p_until<h.since THEN RETURN h; END IF;
 terminal:=floor(public.kq_game_elapsed_seconds(h.since,p_until,cut)/21600);
 IF terminal<=h.slot THEN RETURN h; END IF;
 -- A single drying segment can be long. Its last eight days cover the bounded
 -- streaks; active Olla fills and watering have their own anchor transitions.
 IF terminal-h.slot>32 THEN h.slot:=terminal-32; h.dry:=0;h.air:=0;h.balanced:=0; END IF;
 FOR i IN h.slot+1..terminal LOOP
  sample_at:=public.kq_game_elapsed_deadline(h.since,i*21600::numeric,cut);
  water:=public.kq_bed_habitat_water(r,sample_at);
  air_index:=public.kq_bed_habitat_air(p_structure,water);
  h.water_last:=round(water);h.air_last:=air_index;h.slot:=i;
  IF water<42 THEN
   h.dry:=least(4,h.dry+1);h.air:=0;h.balanced:=0;
   IF h.dry=4 THEN h.pressure:='dry'; END IF;
  ELSIF air_index<30 THEN
   h.air:=least(4,h.air+1);h.dry:=0;h.balanced:=0;
   IF h.air=4 THEN h.pressure:='air'; END IF;
  ELSE
   h.balanced:=least(2,h.balanced+1);h.air:=0;h.dry:=0;
   IF h.balanced=2 THEN h.pressure:='none'; END IF;
  END IF;
 END LOOP;
 RETURN h;
END $$;

-- Existing writes settle old conditions at the saved event time, not the
-- time of reopening the phone. Same-anchor unrelated updates are no-ops.
CREATE FUNCTION public.kq_bed_habitat_checkpoint() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE h public.kq_bed_habitat_history%rowtype; b public.kq_living_beds%rowtype;
 event_at timestamptz; finish boolean:=false;
BEGIN
 IF TG_OP='INSERT' THEN
  IF NEW.campaign_id IS NOT NULL OR NEW.status<>'active' OR NEW.warehouse_zone_id IS NULL THEN RETURN NULL; END IF;
  IF EXISTS(SELECT FROM public.kq_living_beds b0 WHERE b0.user_id=NEW.user_id AND b0.zone_id=NEW.warehouse_zone_id AND b0.active_run=NEW.id) THEN
   INSERT INTO public.kq_bed_habitat_history AS previous(user_id,zone_id,run_id,since)
   VALUES(NEW.user_id,NEW.warehouse_zone_id,NEW.id,greatest(NEW.started_at,statement_timestamp()))
   ON CONFLICT(user_id,zone_id) DO UPDATE SET run_id=excluded.run_id,since=excluded.since,slot=0,
     dry=0,air=0,balanced=0,water_last=NULL,air_last=NULL,closed_at=NULL;
  END IF;
  RETURN NULL;
 END IF;
 IF OLD.campaign_id IS NOT NULL OR OLD.status<>'active' OR OLD.warehouse_zone_id IS NULL THEN RETURN NULL; END IF;
 IF TG_OP='DELETE' THEN finish:=true;
 ELSE
  finish:=NEW.status<>'active' OR coalesce((NEW.state->>'cultureDead')::boolean,false) OR
   coalesce(NEW.state->>'phase'='complete' OR (NEW.state->>'stageIndex')::int>=5
     OR ((NEW.state->>'stageIndex')::int=4 AND NEW.state->>'phase'='resolved'),false);
  IF NOT finish AND NEW.warehouse_water_at IS NOT DISTINCT FROM OLD.warehouse_water_at
   AND NEW.warehouse_water_percent IS NOT DISTINCT FROM OLD.warehouse_water_percent
   AND NEW.warehouse_olla_start IS NOT DISTINCT FROM OLD.warehouse_olla_start
   AND NEW.warehouse_olla_end IS NOT DISTINCT FROM OLD.warehouse_olla_end
   AND NEW.warehouse_olla_ml IS NOT DISTINCT FROM OLD.warehouse_olla_ml
   AND NEW.warehouse_olla_area IS NOT DISTINCT FROM OLD.warehouse_olla_area
   AND NEW.warehouse_medium_rate_percent IS NOT DISTINCT FROM OLD.warehouse_medium_rate_percent
   AND NEW.warehouse_pot_rate_percent IS NOT DISTINCT FROM OLD.warehouse_pot_rate_percent
   AND NEW.state->'stageIndex' IS NOT DISTINCT FROM OLD.state->'stageIndex'
   AND NEW.state->'livingBedMulch' IS NOT DISTINCT FROM OLD.state->'livingBedMulch' THEN
    RETURN NULL;
  END IF;
 END IF;
 SELECT * INTO b FROM public.kq_living_beds WHERE user_id=OLD.user_id AND zone_id=OLD.warehouse_zone_id;
 IF NOT FOUND THEN RETURN NULL; END IF;
 SELECT * INTO h FROM public.kq_bed_habitat_history WHERE user_id=b.user_id AND zone_id=b.zone_id AND run_id=OLD.id FOR UPDATE;
 IF NOT FOUND OR h.closed_at IS NOT NULL THEN RETURN NULL; END IF;
 event_at:=CASE WHEN finish THEN clock_timestamp()
   WHEN NEW.warehouse_water_at IS DISTINCT FROM OLD.warehouse_water_at THEN coalesce(NEW.warehouse_water_at,clock_timestamp())
   ELSE clock_timestamp() END;
 IF finish AND TG_OP='UPDATE' AND NEW.warehouse_water_at IS DISTINCT FROM OLD.warehouse_water_at
 THEN event_at:=coalesce(NEW.warehouse_water_at,event_at); END IF;
 h:=public.kq_bed_habitat_project(h,OLD,coalesce((b.mix#>>'{profile,air}')::int,50),event_at);
 UPDATE public.kq_bed_habitat_history SET slot=h.slot,dry=h.dry,air=h.air,balanced=h.balanced,
  pressure=h.pressure,water_last=h.water_last,air_last=h.air_last,closed_at=CASE WHEN finish THEN event_at END
 WHERE user_id=b.user_id AND zone_id=b.zone_id AND run_id=OLD.id;
 RETURN NULL;
END $$;
CREATE TRIGGER kq_zz_bed_habitat_checkpoint AFTER INSERT OR UPDATE OF state,status,
 warehouse_water_at,warehouse_water_percent,warehouse_olla_start,warehouse_olla_end,warehouse_olla_ml,warehouse_olla_area,
 warehouse_medium_rate_percent,warehouse_pot_rate_percent OR DELETE ON public.kq_runs
 FOR EACH ROW EXECUTE FUNCTION public.kq_bed_habitat_checkpoint();

CREATE FUNCTION public.kq_bed_habitat_summary(b public.kq_living_beds,p_at timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE h public.kq_bed_habitat_history%rowtype; r public.kq_runs%rowtype; water_now numeric; air_now int;
 structure int:=coalesce((b.mix#>>'{profile,air}')::int,50);
BEGIN
 SELECT * INTO h FROM public.kq_bed_habitat_history WHERE user_id=b.user_id AND zone_id=b.zone_id;
 IF NOT FOUND THEN RETURN NULL; END IF;
 IF h.closed_at IS NULL THEN
  SELECT * INTO r FROM public.kq_runs WHERE id=h.run_id AND user_id=b.user_id AND campaign_id IS NULL AND status='active';
  IF NOT FOUND THEN RETURN NULL; END IF;
  h:=public.kq_bed_habitat_project(h,r,structure,p_at);
  water_now:=public.kq_bed_habitat_water(r,p_at); air_now:=public.kq_bed_habitat_air(structure,water_now);
 ELSE
  -- Between cycles show the last observed values, never a fictional live reading.
  IF b.active_run IS NOT NULL AND b.active_run IS DISTINCT FROM h.run_id THEN RETURN NULL; END IF;
  water_now:=h.water_last; air_now:=h.air_last;
 END IF;
 RETURN jsonb_build_object('active',h.closed_at IS NULL,'pressure',h.pressure,'dry',h.dry,'air',h.air,
  'balanced',h.balanced,'samples',h.slot,'water',round(water_now),'airIndex',air_now,'structure',structure,
  'dryNow',coalesce(water_now<42,false),'airNow',coalesce(air_now<30,false));
END $$;

CREATE FUNCTION public.kq_bed_colony_benefits(b public.kq_living_beds,p_at timestamptz) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT c.state||CASE WHEN h.summary IS NULL THEN '{}'::jsonb
  ELSE jsonb_build_object('habitat',h.summary,
   'recycleSteady',c.state->>'recycleSteady'='true' AND h.summary->>'pressure'='none',
   'fastCompost',c.state->>'fastCompost'='true' AND h.summary->>'pressure'='none') END
 FROM (SELECT public.kq_bed_habitat_summary(b,p_at) summary) h
 CROSS JOIN (SELECT public.kq_bed_colony_state(b,public.kq_bed_colony_day(p_at)) state) c;
$$;

DO $apply$
DECLARE body text; anchor text;
BEGIN
 body:=pg_get_functiondef('public.kq_living_bed_snapshot(uuid)'::regprocedure);
 anchor:=$a$'colonies',public.kq_bed_colony_state(b,public.kq_bed_colony_day(statement_timestamp())),$a$;
 IF length(body)-length(replace(body,anchor,''))<>length(anchor) THEN RAISE EXCEPTION 'kq_habitat_snapshot_drift'; END IF;
 EXECUTE replace(body,anchor,$b$'colonies',public.kq_bed_colony_benefits(b,statement_timestamp()),$b$);
 body:=pg_get_functiondef('public.kq_medium_before_bed_blends(uuid,uuid,jsonb)'::regprocedure);
 anchor:=$a$public.kq_bed_colony_state(b,public.kq_bed_colony_day(statement_timestamp()))$a$;
 IF length(body)-length(replace(body,anchor,''))<>2*length(anchor) THEN RAISE EXCEPTION 'kq_habitat_benefit_drift'; END IF;
 EXECUTE replace(body,anchor,$b$public.kq_bed_colony_benefits(b,now_at)$b$);
END $apply$;

REVOKE ALL ON FUNCTION public.kq_bed_habitat_water(public.kq_runs,timestamptz), public.kq_bed_habitat_air(int,numeric),
 public.kq_bed_habitat_project(public.kq_bed_habitat_history,public.kq_runs,int,timestamptz), public.kq_bed_habitat_checkpoint(),
 public.kq_bed_habitat_summary(public.kq_living_beds,timestamptz), public.kq_bed_colony_benefits(public.kq_living_beds,timestamptz)
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
