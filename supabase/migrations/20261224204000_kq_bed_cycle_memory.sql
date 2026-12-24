BEGIN;
SET LOCAL lock_timeout='5s';

-- Keep only observed lifecycle markers, separately from the short action log.
-- Existing rows are not rewritten; their still-visible markers are retained on
-- the next real audit event. No nutrient calculation, clock or game action.
ALTER TABLE public.kq_bed_timeline
 ADD COLUMN milestones jsonb NOT NULL DEFAULT '[]'::jsonb
 CHECK(jsonb_typeof(milestones)='array' AND jsonb_array_length(milestones)<=48);

CREATE FUNCTION public.kq_bed_memory_merge(entries jsonb)
RETURNS jsonb LANGUAGE sql STABLE STRICT SET search_path='' AS $$
 WITH observed AS (
  SELECT item,(item->>'at')::timestamptz stamp,n
  FROM jsonb_array_elements(entries) WITH ORDINALITY t(item,n)
  WHERE item->>'kind' IN ('sow','close') AND item->>'at' IS NOT NULL
 ), identified AS (
  SELECT item,stamp,n FROM observed o
  WHERE isfinite(stamp) AND (o.item?'runId' OR NOT EXISTS(
   SELECT FROM observed k WHERE k.item?'runId' AND k.item->>'kind'=o.item->>'kind' AND k.stamp=o.stamp))
 ), unique_markers AS (
  SELECT DISTINCT ON (item->>'kind',coalesce(item->>'runId',stamp::text)) item,stamp,n
  FROM identified ORDER BY item->>'kind',coalesce(item->>'runId',stamp::text),n
 )
 SELECT coalesce(jsonb_agg(item ORDER BY stamp,n),'[]'::jsonb)
 FROM (SELECT item,stamp,n FROM unique_markers ORDER BY stamp DESC,n DESC LIMIT 48) limited
$$;

CREATE FUNCTION public.kq_bed_memory_remember()
RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF TG_OP='INSERT' THEN
  NEW.milestones:=public.kq_bed_memory_merge(NEW.events);
 ELSE
  -- OLD.events matters on the first write after upgrade, when the oldest
  -- visible lifecycle marker may be removed from the 16-entry window.
  NEW.milestones:=public.kq_bed_memory_merge(OLD.milestones||OLD.events||NEW.events);
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_bed_memory_remember BEFORE INSERT OR UPDATE OF events
 ON public.kq_bed_timeline FOR EACH ROW EXECUTE FUNCTION public.kq_bed_memory_remember();

-- Lifecycle writes have a stable run identity. Preserve a delayed marker
-- even when the ordinary 16-event log has already evicted its timestamp.
-- The old log still records exactly what it did before; never attach a
-- present-day habitat summary to an older event.
CREATE OR REPLACE FUNCTION public.kq_bed_log_cycle()
RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE kind text; stamp timestamptz; newest timestamptz; marker jsonb;
BEGIN
 IF TG_OP='INSERT' OR OLD.run_id IS DISTINCT FROM NEW.run_id THEN
  kind:='sow'; stamp:=NEW.since;
 ELSIF OLD.closed_at IS NULL AND NEW.closed_at IS NOT NULL THEN
  kind:='close'; stamp:=NEW.closed_at;
 ELSE RETURN NULL;
 END IF;
 SELECT (events->-1->>'at')::timestamptz INTO newest FROM public.kq_bed_timeline
  WHERE user_id=NEW.user_id AND zone_id=NEW.zone_id;
 PERFORM public.kq_bed_log_action(NEW.user_id,NEW.zone_id,kind,NULL,stamp);
 IF newest IS NULL OR stamp>=newest THEN
  SELECT e INTO marker FROM public.kq_bed_timeline t
   CROSS JOIN LATERAL jsonb_array_elements(t.events) WITH ORDINALITY a(e,n)
   WHERE t.user_id=NEW.user_id AND t.zone_id=NEW.zone_id
    AND e->>'kind'=kind AND (e->>'at')::timestamptz=stamp ORDER BY n DESC LIMIT 1;
 END IF;
 marker:=coalesce(marker,jsonb_build_object('kind',kind,'at',stamp))||jsonb_build_object('runId',NEW.run_id);
 UPDATE public.kq_bed_timeline SET milestones=public.kq_bed_memory_merge(milestones||jsonb_build_array(marker))
  WHERE user_id=NEW.user_id AND zone_id=NEW.zone_id;
 RETURN NULL;
END $$;

ALTER FUNCTION public.kq_living_bed_snapshot(uuid) RENAME TO kq_living_bed_snapshot_before_memory;
CREATE FUNCTION public.kq_living_bed_snapshot(p_user uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE base jsonb:=public.kq_living_bed_snapshot_before_memory(p_user); p record; markers jsonb;
BEGIN
 FOR p IN SELECT zone_id,events,milestones FROM public.kq_bed_timeline WHERE user_id=p_user LOOP
  IF base#>ARRAY['beds',p.zone_id] IS NULL THEN CONTINUE; END IF;
  markers:=CASE WHEN jsonb_array_length(p.milestones)=0 THEN public.kq_bed_memory_merge(p.events) ELSE p.milestones END;
  IF jsonb_array_length(markers)>0 THEN
   base:=jsonb_set(base,ARRAY['beds',p.zone_id,'cycleMemory'],markers);
  END IF;
 END LOOP;
 RETURN base;
END $$;
REVOKE ALL ON FUNCTION public.kq_bed_memory_merge(jsonb),public.kq_bed_memory_remember(),
 public.kq_living_bed_snapshot_before_memory(uuid),public.kq_living_bed_snapshot(uuid),public.kq_bed_log_cycle()
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
