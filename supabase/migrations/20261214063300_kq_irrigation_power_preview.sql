BEGIN;

-- Outages in this engine belong to the culture run, not to the whole building.
CREATE TABLE public.kq_irrigation_power_windows (
 user_id uuid NOT NULL REFERENCES public.kq_equipment_wallets(user_id) ON DELETE CASCADE,
 run_id uuid NOT NULL REFERENCES public.kq_runs(id) ON DELETE CASCADE,
 starts_at timestamptz NOT NULL,
 ends_at timestamptz,
 CHECK (ends_at IS NULL OR ends_at>=starts_at),
 PRIMARY KEY(user_id,run_id,starts_at)
);
CREATE UNIQUE INDEX kq_irrigation_power_open ON public.kq_irrigation_power_windows(user_id,run_id) WHERE ends_at IS NULL;
ALTER TABLE public.kq_irrigation_power_windows ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.kq_irrigation_power_windows FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.kq_irrigation_power_notice() RETURNS text
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT 'Centrale hors tension pour cette culture. Arrose à la main en attendant.'::text
$$;

CREATE FUNCTION public.kq_irrigation_power_edge() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE at_time timestamptz;
BEGIN
 IF NOT EXISTS(SELECT FROM public.kq_room_life_preview_accounts WHERE user_id=NEW.user_id) THEN RETURN NEW; END IF;
 IF TG_OP='UPDATE' AND (OLD.state->'powerOutage'='true'::jsonb) IS NOT DISTINCT FROM (NEW.state->'powerOutage'='true'::jsonb) THEN
  RETURN NEW;
 END IF;
 at_time:=coalesce(nullif(current_setting('kq.irrigation_transition_at',true),'')::timestamptz,clock_timestamp());
 IF NEW.state->'powerOutage'='true'::jsonb THEN
   INSERT INTO public.kq_irrigation_power_windows(user_id,run_id,starts_at) VALUES(NEW.user_id,NEW.id,at_time)
    ON CONFLICT DO NOTHING;
   -- An in-progress pass is immediately and durably blocked. Future slots
   -- remain queued until their own window can be evaluated at settlement.
   WITH stopped AS (
    UPDATE public.kq_warehouse_irrigation_cycles c SET finished=true,reason=public.kq_irrigation_power_notice()
     WHERE c.user_id=NEW.user_id AND c.run_id=NEW.id AND NOT c.finished AND c.starts_at<=at_time AND c.ends_at>at_time
    RETURNING station_id,zone_id
   )
   INSERT INTO public.kq_warehouse_irrigation_history(user_id,occurred_at,station_id,zone_id,kind,reason)
    SELECT NEW.user_id,at_time,station_id,zone_id,'blocked',public.kq_irrigation_power_notice() FROM stopped;
 ELSE
   UPDATE public.kq_irrigation_power_windows SET ends_at=greatest(starts_at,at_time)
    WHERE user_id=NEW.user_id AND run_id=NEW.id AND ends_at IS NULL;
   -- Only restart an enabled programme explicitly suspended by this cause.
   IF TG_OP='UPDATE' AND OLD.state->'powerOutage'='true'::jsonb AND NEW.status::text='active' THEN
     UPDATE public.kq_warehouse_irrigation_links SET next_at=at_time+interval '30 seconds',block_reason=NULL
      WHERE user_id=NEW.user_id AND zone_id=NEW.warehouse_zone_id AND connected AND program_kind IS NOT NULL
       AND next_at IS NULL AND block_reason=public.kq_irrigation_power_notice();
   END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_irrigation_power_edge AFTER INSERT OR UPDATE OF state ON public.kq_runs
 FOR EACH ROW EXECUTE FUNCTION public.kq_irrigation_power_edge();

CREATE FUNCTION public.kq_irrigation_power_until(who uuid,run uuid,begins timestamptz,ends timestamptz) RETURNS timestamptz
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT coalesce(
   (SELECT max(coalesce(w.ends_at,'infinity'::timestamptz)) FROM public.kq_irrigation_power_windows w
    WHERE w.user_id=who AND w.run_id=run AND w.starts_at<ends AND coalesce(w.ends_at,'infinity'::timestamptz)>begins
      AND (w.ends_at IS NULL OR w.ends_at>w.starts_at)),
   -- A pre-existing outage has no recorded start. Do not invent a
   -- historical interval; only use the latest observed run state.
   (SELECT 'infinity'::timestamptz FROM public.kq_runs r WHERE r.user_id=who AND r.id=run
     AND r.state->'powerOutage'='true'::jsonb AND ends>r.updated_at
     AND NOT EXISTS(SELECT FROM public.kq_irrigation_power_windows w
       WHERE w.user_id=who AND w.run_id=run AND w.ends_at IS NULL)))
 WHERE EXISTS(SELECT FROM public.kq_room_life_preview_accounts WHERE user_id=who)
$$;

CREATE FUNCTION public.kq_irrigation_zone_power_until(who uuid,zone text,tick timestamptz) RETURNS timestamptz
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT max(public.kq_irrigation_power_until(who,r.id,tick,tick+interval '1 microsecond'))
 FROM public.kq_runs r WHERE r.user_id=who AND r.warehouse_zone_id=zone AND r.status::text='active'
$$;

REVOKE ALL ON FUNCTION public.kq_irrigation_power_notice(),public.kq_irrigation_power_edge(),
 public.kq_irrigation_power_until(uuid,uuid,timestamptz,timestamptz),
 public.kq_irrigation_zone_power_until(uuid,text,timestamptz) FROM PUBLIC,anon,authenticated,service_role;

DO $$
DECLARE def text; edit record;
BEGIN
 FOR edit IN SELECT * FROM (VALUES
 ('public.kq_irrigation_queue(uuid,jsonb,text,text,text,timestamptz,boolean)'::regprocedure,
  $old$ IF issue IS NOT NULL THEN RETURN issue; END IF;
 IF EXISTS$old$,
  $new$ IF issue IS NOT NULL THEN RETURN issue; END IF;
 IF public.kq_irrigation_power_until(p_user,need.run_id,p_at,p_at+interval '1 microsecond') IS NOT NULL
 THEN RETURN public.kq_irrigation_power_notice(); END IF;
 IF EXISTS$new$),
 ('public.kq_warehouse_station_water_settle(uuid,jsonb,timestamptz)'::regprocedure,
  $old$     THEN event.at+interval '1 hour' END,$old$,
  $new$     THEN event.at+interval '1 hour'
     WHEN issue=public.kq_irrigation_power_notice()
     THEN nullif(public.kq_irrigation_zone_power_until(p_user,event.zone_id,event.at),'infinity'::timestamptz)+interval '30 seconds' END,$new$),
 ('public.kq_warehouse_station_water_settle(uuid,jsonb,timestamptz)'::regprocedure,
  $old$    supplied:=need.area;$old$,
  $new$    IF public.kq_irrigation_power_until(p_user,event.run_id,(SELECT c.starts_at FROM public.kq_warehouse_irrigation_cycles c
       WHERE c.user_id=p_user AND c.id=event.id),event.at) IS NOT NULL
    THEN issue:=public.kq_irrigation_power_notice(); END IF;
   END IF;
   IF issue IS NULL THEN
    supplied:=need.area;$new$),
 ('public.kq_irrigation_command(uuid,jsonb,jsonb,uuid,timestamptz)'::regprocedure,
  $old$    IF need.area>60 THEN RAISE EXCEPTION 'kq_irrigation_capacity'; END IF;$old$,
  $new$    IF public.kq_irrigation_power_until(p_user,need.run_id,p_at,p_at+interval '1 microsecond') IS NOT NULL
    THEN RAISE EXCEPTION 'kq_irrigation_unpowered'; END IF;
    IF need.area>60 THEN RAISE EXCEPTION 'kq_irrigation_capacity'; END IF;$new$),
 ('public.kq_irrigation_command(uuid,jsonb,jsonb,uuid,timestamptz)'::regprocedure,
  $old$   UPDATE public.kq_warehouse_irrigation_links SET program_kind=kind,
    next_at=CASE WHEN issue IS NULL THEN p_at+interval '30 seconds' END,block_reason=issue$old$,
  $new$   IF issue IS NULL AND public.kq_irrigation_zone_power_until(p_user,zone,p_at) IS NOT NULL
   THEN issue:=public.kq_irrigation_power_notice(); END IF;
   UPDATE public.kq_warehouse_irrigation_links SET program_kind=kind,
    next_at=CASE WHEN issue IS NULL THEN p_at+interval '30 seconds' END,block_reason=issue$new$),
 ('public.kq_station_nutrition_quote(uuid,jsonb,jsonb,timestamptz)'::regprocedure,
  $old$  CASE WHEN need.run_id IS NULL THEN 'Aucune culture active dans la zone.' END,$old$,
  $new$  CASE WHEN need.run_id IS NULL THEN 'Aucune culture active dans la zone.' END,
  CASE WHEN public.kq_irrigation_power_until(p_user,need.run_id,p_at,p_at+interval '1 microsecond') IS NOT NULL
     THEN public.kq_irrigation_power_notice() END,$new$),
 ('public.kq_irrigation_snapshot(uuid,jsonb,timestamptz)'::regprocedure,
  $old$   WHEN t.litres>0 THEN 'ready'$old$,
  $new$   WHEN (SELECT bool_and(public.kq_irrigation_power_until(p_user,r.id,p_at,p_at+interval '1 microsecond') IS NOT NULL)
     FROM public.kq_warehouse_irrigation_links l JOIN public.kq_runs r ON r.user_id=l.user_id AND r.warehouse_zone_id=l.zone_id
     WHERE l.user_id=p_user AND l.station_id=s.id AND l.connected AND r.status::text='active') IS TRUE THEN 'unpowered'
   WHEN t.litres>0 THEN 'ready'$new$),
 ('public.kq_irrigation_snapshot(uuid,jsonb,timestamptz)'::regprocedure,
  $old$'reason',coalesce(l.issue,l.block_reason),$old$,
  $new$'powerBlocked',public.kq_irrigation_zone_power_until(p_user,l.id,p_at) IS NOT NULL,
    'reason',coalesce(l.issue,CASE WHEN public.kq_irrigation_zone_power_until(p_user,l.id,p_at) IS NOT NULL
      THEN public.kq_irrigation_power_notice() END,l.block_reason),$new$)
 ) edits(target,before_text,after_text) LOOP
  def:=pg_get_functiondef(edit.target);
  IF length(def)-length(replace(def,edit.before_text,''))<>length(edit.before_text)
   THEN RAISE EXCEPTION 'irrigation power anchor changed: %',edit.target; END IF;
  EXECUTE replace(def,edit.before_text,edit.after_text);
 END LOOP;
END $$;

COMMIT;
