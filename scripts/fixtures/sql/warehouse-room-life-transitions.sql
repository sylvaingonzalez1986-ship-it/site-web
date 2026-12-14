-- PGlite only. Freeze the prior geometry and zone set at a trusted game edge.
-- The controlled time source lives only in the isolated test database.
CREATE TABLE public.kq_room_life_lab_clock(at timestamptz NOT NULL);
CREATE TABLE public.kq_room_life_lab_cursor (
 user_id uuid PRIMARY KEY, since timestamptz NOT NULL, plan jsonb NOT NULL, zones text[] NOT NULL
);
ALTER TABLE public.kq_room_life_lab_clock ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kq_room_life_lab_cursor ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.kq_room_life_lab_clock,public.kq_room_life_lab_cursor FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.kq_room_life_lab_game_edge(who uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE prior public.kq_room_life_lab_cursor%ROWTYPE; tick timestamptz; layout jsonb; running text[];
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||who::text,0));
 SELECT at INTO STRICT tick FROM public.kq_room_life_lab_clock;
 SELECT * INTO prior FROM public.kq_room_life_lab_cursor WHERE user_id=who;
 IF FOUND THEN
   IF tick<prior.since THEN RAISE EXCEPTION 'room_life_transition_out_of_order'; END IF;
   IF tick>prior.since AND cardinality(prior.zones)>0 THEN
     PERFORM public.kq_room_life_lab_settle(who,prior,tick);
   END IF;
 END IF;
 SELECT state INTO layout FROM public.kq_warehouse_layouts WHERE user_id=who;
 SELECT coalesce(array_agg(DISTINCT warehouse_zone_id ORDER BY warehouse_zone_id),'{}') INTO running
 FROM public.kq_runs WHERE user_id=who AND status='active' AND warehouse_zone_id IS NOT NULL;
 -- Keep the complete plan so a standby unit can take over at a failure edge.
 layout:=coalesce(layout,'{"zones":[]}');
 INSERT INTO public.kq_room_life_lab_cursor VALUES(who,tick,layout,running)
 ON CONFLICT (user_id) DO UPDATE SET since=excluded.since,plan=excluded.plan,zones=excluded.zones;
END $$;

CREATE FUNCTION public.kq_room_life_lab_on_run() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF TG_OP='UPDATE' AND NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF;
 IF NEW.warehouse_zone_id IS NULL THEN RETURN NEW; END IF;
 PERFORM public.kq_room_life_lab_game_edge(NEW.user_id);
 RETURN NEW;
END $$;

CREATE FUNCTION public.kq_room_life_lab_on_layout() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.state IS DISTINCT FROM OLD.state
 AND EXISTS(SELECT FROM public.kq_room_life_lab_cursor WHERE user_id=NEW.user_id)
 THEN PERFORM public.kq_room_life_lab_game_edge(NEW.user_id); END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_room_life_lab_on_run AFTER INSERT OR UPDATE OF status ON public.kq_runs
 FOR EACH ROW EXECUTE FUNCTION public.kq_room_life_lab_on_run();
CREATE TRIGGER kq_room_life_lab_on_layout AFTER UPDATE OF state ON public.kq_warehouse_layouts
 FOR EACH ROW EXECUTE FUNCTION public.kq_room_life_lab_on_layout();
REVOKE ALL ON FUNCTION public.kq_room_life_lab_game_edge(uuid),public.kq_room_life_lab_on_run(),public.kq_room_life_lab_on_layout()
 FROM PUBLIC,anon,authenticated,service_role;
