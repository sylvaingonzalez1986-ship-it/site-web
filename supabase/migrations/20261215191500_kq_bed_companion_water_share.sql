BEGIN;
SET LOCAL lock_timeout='5s';

-- Fictional establishment demand, in moisture-index points per game day.
-- Windows are created only by a confirmed new planting, never on a read.
-- The old bed is unchanged until such a choice; the anchor stays untouched.
CREATE TABLE public.kq_bed_root_water_windows (
 user_id uuid NOT NULL, zone_id text NOT NULL, plant_id uuid NOT NULL,
 starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL,
 demand_per_day numeric(7,4) NOT NULL CHECK(demand_per_day>0 AND demand_per_day<=2),
 PRIMARY KEY(user_id,zone_id,plant_id),
 FOREIGN KEY(user_id,zone_id) REFERENCES public.kq_living_beds(user_id,zone_id) ON DELETE CASCADE,
 CHECK(ends_at>=starts_at)
);
CREATE INDEX kq_bed_root_water_window_period
 ON public.kq_bed_root_water_windows(user_id,zone_id,ends_at,starts_at);
ALTER TABLE public.kq_bed_root_water_windows ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_bed_root_water_windows FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.kq_bed_root_water_demand(p_user uuid,p_zone text,p_from timestamptz,p_to timestamptz)
RETURNS numeric LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT coalesce(sum(w.demand_per_day*public.kq_game_elapsed_seconds(
  greatest(w.starts_at,p_from),least(w.ends_at,p_to),public.rpc_kq_game_clock_cutover())/14400),0)
 FROM public.kq_bed_root_water_windows w
 WHERE w.user_id=p_user AND w.zone_id=p_zone AND p_from<p_to
  AND w.ends_at>p_from AND w.starts_at<p_to AND w.ends_at>w.starts_at
$$;

-- Deduct only additional demand: the base curve already includes crop drying.
-- Within an Olla window, calculate passive supply on the original real dates.
-- Split at its end so earlier demand cannot be charged against later supply.
CREATE FUNCTION public.kq_bed_water_with_companions(
 r public.kq_runs,p_level numeric,p_anchor timestamptz,p_stage int,p_at timestamptz)
RETURNS numeric LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE
 rate int:=round(r.warehouse_medium_rate_percent*r.warehouse_pot_rate_percent/100.0)::int;
 floor_water numeric:=(public.kq_warehouse_care_rules()->>'minimum')::numeric;
 span_end timestamptz; dry numeric; gain numeric;
 demand numeric:=CASE WHEN r.campaign_id IS NULL AND r.status='active' THEN
  public.kq_bed_root_water_demand(r.user_id,r.warehouse_zone_id,p_anchor,p_at) ELSE 0 END;
BEGIN
 IF demand=0 THEN
  RETURN public.kq_olla_water(p_level,p_anchor,p_stage,p_at,r.state,r.warehouse_zone_id,
   rate,r.warehouse_olla_start,r.warehouse_olla_end,r.warehouse_olla_ml,r.warehouse_olla_area);
 END IF;
 IF r.warehouse_olla_start IS NULL OR p_at<=r.warehouse_olla_start OR p_anchor>=r.warehouse_olla_end THEN
  RETURN greatest(floor_water,public.kq_medium_water_percent(p_level,p_anchor,p_stage,p_at,r.state,r.warehouse_zone_id,rate)-demand);
 END IF;
 span_end:=least(p_at,r.warehouse_olla_end);
 dry:=greatest(floor_water,public.kq_medium_water_percent(p_level,p_anchor,p_stage,span_end,r.state,r.warehouse_zone_id,rate)
  -public.kq_bed_root_water_demand(r.user_id,r.warehouse_zone_id,p_anchor,span_end));
 gain:=greatest(0,coalesce(public.kq_olla_fraction(span_end,r.warehouse_olla_start,r.warehouse_olla_end)
  -public.kq_olla_fraction(p_anchor,r.warehouse_olla_start,r.warehouse_olla_end),0))
  *coalesce((r.warehouse_olla_ml::numeric/nullif(r.warehouse_olla_area,0))*0.028,0);
 dry:=greatest(dry,least(65,dry+gain));
 IF p_at<=r.warehouse_olla_end THEN RETURN dry; END IF;
 RETURN greatest(floor_water,
  public.kq_medium_water_percent(dry,r.warehouse_olla_end,p_stage,p_at,r.state,r.warehouse_zone_id,rate)
  -public.kq_bed_root_water_demand(r.user_id,r.warehouse_zone_id,r.warehouse_olla_end,p_at));
END $$;

CREATE OR REPLACE FUNCTION public.kq_bed_habitat_water(r public.kq_runs,p_at timestamptz)
RETURNS numeric LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT public.kq_bed_water_with_companions(r,r.warehouse_water_percent,coalesce(r.warehouse_water_at,r.started_at),
   coalesce((r.state->>'stageIndex')::int,0),p_at)
$$;

DO $apply$
DECLARE body text; needle text; replacement text; instant text;
BEGIN
 body:=replace(pg_get_functiondef('public.rpc_kq_medium(uuid,uuid,jsonb)'::regprocedure),E'\r\n',E'\n');
 needle:='INSERT INTO public.kq_medium_receipts VALUES(p_user_id,p_request_key,p_command);';
 replacement:=$s$-- Preserve already settled prefixes. New demand is never backdated.
 IF action='bed-companion-plant' AND container='bed' THEN
  INSERT INTO public.kq_bed_root_water_windows VALUES(p_user_id,z,p_request_key,at_time,
   public.kq_game_elapsed_deadline(at_time,12*14400::numeric,public.rpc_kq_game_clock_cutover()),
   (cfg->>'waterUse')::numeric/(2*greatest(1,b.area)));
 ELSIF action='bed-companion-remove' AND a->>'container'='bed' THEN
  UPDATE public.kq_bed_root_water_windows SET ends_at=greatest(starts_at,least(ends_at,at_time))
   WHERE user_id=p_user_id AND zone_id=z AND plant_id=ident::uuid;
 END IF;
 INSERT INTO public.kq_medium_receipts VALUES(p_user_id,p_request_key,p_command);$s$;
 IF length(body)-length(replace(body,needle,''))<>length(needle)
  THEN RAISE EXCEPTION 'kq_root_water_command_drift'; END IF;
 EXECUTE replace(body,needle,replacement);

 body:=replace(pg_get_functiondef('public.kq_warehouse_water_before_stage()'::regprocedure),E'\r\n',E'\n');
 FOREACH instant IN ARRAY ARRAY['work_time','at'] LOOP
  needle:='public.kq_olla_water(level,level_at,old_stage,'||instant||',OLD.state,OLD.warehouse_zone_id,round(OLD.warehouse_medium_rate_percent*OLD.warehouse_pot_rate_percent/100.0)::int,OLD.warehouse_olla_start,OLD.warehouse_olla_end,OLD.warehouse_olla_ml,OLD.warehouse_olla_area)';
  IF length(body)-length(replace(body,needle,''))<>length(needle)
   THEN RAISE EXCEPTION 'kq_root_water_stage_drift: %',instant; END IF;
  body:=replace(body,needle,'public.kq_bed_water_with_companions(OLD,level,level_at,old_stage,'||instant||')');
 END LOOP;
 EXECUTE body;

 -- A resting bac still has integer water slots. The difference of accumulated
 -- whole points retains fractions across reads/slots until the next true refill.
 body:=replace(pg_get_functiondef('public.kq_bed_rest_project(public.kq_bed_habitat_history,public.kq_living_beds,timestamptz)'::regprocedure),E'\r\n',E'\n');
 needle:='water:=greatest(0,water-CASE WHEN covered_now THEN 1 ELSE 3 END);';
 replacement:=$s$water:=greatest(0,water-CASE WHEN covered_now THEN 1 ELSE 3 END
   - (floor(public.kq_bed_root_water_demand(b.user_id,b.zone_id,anchor_at,sample_at))
    -floor(public.kq_bed_root_water_demand(b.user_id,b.zone_id,anchor_at,
      public.kq_game_elapsed_deadline(anchor_at,(i-anchor_slot-1)*21600::numeric,cut))))::int);$s$;
 IF length(body)-length(replace(body,needle,''))<>length(needle)
  THEN RAISE EXCEPTION 'kq_root_water_rest_drift'; END IF;
 EXECUTE replace(body,needle,replacement);
END $apply$;

REVOKE ALL ON FUNCTION public.kq_bed_root_water_demand(uuid,text,timestamptz,timestamptz),
 public.kq_bed_water_with_companions(public.kq_runs,numeric,timestamptz,int,timestamptz)
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
