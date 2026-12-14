BEGIN;
SET LOCAL lock_timeout='5s';

-- One private, bounded log per physical bed. No observation writes or
-- historical reconstruction. A newly installed bed in the same slot starts afresh.
CREATE TABLE public.kq_bed_timeline(
 user_id uuid NOT NULL,
 zone_id text NOT NULL,
 events jsonb NOT NULL CHECK(jsonb_typeof(events)='array' AND jsonb_array_length(events) BETWEEN 1 AND 16),
 PRIMARY KEY(user_id,zone_id),
 FOREIGN KEY(user_id,zone_id) REFERENCES public.kq_living_beds(user_id,zone_id) ON DELETE CASCADE
);
ALTER TABLE public.kq_bed_timeline ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_bed_timeline FROM PUBLIC,anon,authenticated,service_role;

-- Adjacent in-crop waterings form a series; keep its latest measured state.
-- Never date an inferred birth/death. A delayed settlement cannot replace
-- a newer checkpoint, or attach a current observation to a historical time.
CREATE FUNCTION public.kq_bed_log_push(entries jsonb, item jsonb)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE last_entry jsonb:=entries->-1;
BEGIN
 IF (item->>'at')::timestamptz < (last_entry->>'at')::timestamptz THEN
  item:=item-ARRAY['water','worms','woodlice','springtails'];
  RETURN (SELECT jsonb_agg(x ORDER BY stamp,n) FROM (
   SELECT x,n,(x->>'at')::timestamptz stamp
   FROM jsonb_array_elements(entries||jsonb_build_array(item)) WITH ORDINALITY t(x,n)
   ORDER BY stamp DESC,n DESC LIMIT 16
  ) delayed);
 END IF;
 IF item->>'kind'='water' AND item->>'detail'='crop'
    AND last_entry->>'kind'='water' AND last_entry->>'detail'='crop' THEN
  IF (item->>'at')::timestamptz = (last_entry->>'at')::timestamptz
    AND item->'water' IS NOT DISTINCT FROM last_entry->'water' THEN RETURN entries; END IF;
  item:=item||jsonb_build_object('count',coalesce((last_entry->>'count')::bigint,1)+1,
                                 'from',coalesce(last_entry->'from',last_entry->'at'));
  entries:=entries - (-1);
 END IF;
 IF jsonb_array_length(entries)>=16 THEN entries:=entries-0; END IF;
 RETURN entries||jsonb_build_array(item);
END $$;

-- A malformed or uninitialised old observation is never a measured zero.
CREATE FUNCTION public.kq_bed_log_count(animals jsonb)
RETURNS int LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 SELECT CASE WHEN jsonb_typeof(animals)='array' THEN jsonb_array_length(animals) END
$$;

-- Read the same habitat as the game, only after an authoritative transition.
-- Counts are tracked living individuals, not capacity points. Missing series
-- are unknown, not zero. All three worm guilds required for a combined total.
CREATE FUNCTION public.kq_bed_log_action(
 owner_id uuid, zone text, event_kind text, event_detail text, event_at timestamptz
) RETURNS void LANGUAGE plpgsql VOLATILE SET search_path='' AS $$
DECLARE habitat jsonb; item jsonb;
BEGIN
 IF event_at IS NULL OR NOT isfinite(event_at) THEN RETURN; END IF;
 -- On a late first watering after a migration the journal may still be
 -- empty, while the ecological cursor already lies *after* this event.
 SELECT CASE WHEN event_kind='water' AND event_detail='crop' AND EXISTS(
   SELECT FROM public.kq_bed_habitat_history h
   WHERE h.user_id=owner_id AND h.zone_id=zone AND (h.closed_at IS NOT NULL
    OR h.since>event_at OR public.kq_game_elapsed_seconds(h.since,event_at,
      public.rpc_kq_game_clock_cutover())<h.slot*21600::numeric))
   THEN NULL ELSE public.kq_bed_habitat_summary(b,event_at) END INTO habitat
 FROM public.kq_living_beds b WHERE b.user_id=owner_id AND b.zone_id=zone;
 IF NOT FOUND THEN RETURN; END IF;
 item:=jsonb_strip_nulls(jsonb_build_object('kind',event_kind,'at',event_at,'detail',event_detail,
   'water',coalesce(habitat->'waterExact',habitat->'water'),
   'worms',public.kq_bed_log_count(habitat#>'{wormLife,epigeic,animals}')
          +public.kq_bed_log_count(habitat#>'{wormLife,endogeic,animals}')
          +public.kq_bed_log_count(habitat#>'{wormLife,anecic,animals}'),
   'woodlice',public.kq_bed_log_count(habitat#>'{arthropodLife,woodlice,animals}'),
   'springtails',public.kq_bed_log_count(habitat#>'{arthropodLife,springtails,animals}')));
 INSERT INTO public.kq_bed_timeline AS t(user_id,zone_id,events)
 VALUES(owner_id,zone,jsonb_build_array(item))
 ON CONFLICT(user_id,zone_id) DO UPDATE SET events=public.kq_bed_log_push(t.events,item);
END $$;

-- Receipt insertion is after validation, but before the normal RPC snapshot.
-- Replays do not insert; failed transactions roll back both receipt and log.
CREATE FUNCTION public.kq_bed_log_receipt()
RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE cmd text:=NEW.command->>'action'; zone text:=NEW.command->>'zoneId'; k text; detail text;
BEGIN
 CASE cmd
  WHEN 'bed-mulch' THEN k:='mulch'; detail:=NEW.command->>'material';
  WHEN 'bed-mulch-remove' THEN k:='remove';
  WHEN 'bed-water-rest' THEN k:='water'; detail:='rest';
  WHEN 'bed-worms' THEN k:='introduce'; detail:=coalesce(NEW.command->>'guild','epigeic');
  WHEN 'bed-fauna' THEN k:='introduce'; detail:='springtails';
  WHEN 'bed-woodlice' THEN k:='introduce'; detail:='woodlice';
  WHEN 'bed-arthropod-reseed' THEN k:='introduce'; detail:=NEW.command->>'kind';
  WHEN 'bed-relocate-fauna' THEN k:='relocate';
  ELSE RETURN NULL;
 END CASE;
 PERFORM public.kq_bed_log_action(NEW.user_id,zone,k,detail,clock_timestamp());
 RETURN NULL;
END $$;
CREATE TRIGGER kq_bed_log_receipt AFTER INSERT ON public.kq_medium_receipts
 FOR EACH ROW WHEN(NEW.command->>'action' LIKE 'bed-%')
 EXECUTE FUNCTION public.kq_bed_log_receipt();

-- Closing can be a loss as well as a harvest. No duplicate event when the
-- same run is released to the dryer or when a later ecology sample is saved.
CREATE FUNCTION public.kq_bed_log_cycle()
RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF TG_OP='INSERT' OR OLD.run_id IS DISTINCT FROM NEW.run_id THEN
  PERFORM public.kq_bed_log_action(NEW.user_id,NEW.zone_id,'sow',NULL,NEW.since);
 ELSIF OLD.closed_at IS NULL AND NEW.closed_at IS NOT NULL THEN
  PERFORM public.kq_bed_log_action(NEW.user_id,NEW.zone_id,'close',NULL,NEW.closed_at);
 END IF;
 RETURN NULL;
END $$;
CREATE TRIGGER kq_bed_log_cycle AFTER INSERT OR UPDATE OF run_id,closed_at ON public.kq_bed_habitat_history
 FOR EACH ROW EXECUTE FUNCTION public.kq_bed_log_cycle();

-- Record an in-crop watering only where the care engine actually wrote it.
-- Do not infer this from any water-rate change (e.g. mulch, stage, Olla).
DO $apply$
DECLARE fn regprocedure:='public.kq_warehouse_care_apply_water(uuid,timestamptz,int,int,int,int)'::regprocedure;
 body text; previous text;
BEGIN
 SELECT prosrc INTO previous FROM pg_proc WHERE oid=fn;
 -- PostgreSQL preserves source line endings; deployed definitions may use CRLF.
 -- Normalize only this encoding detail, not SQL tokens, before validating.
 IF trim(both E' \n' FROM replace(previous,E'\r\n',E'\n'))<>$old$UPDATE public.kq_runs SET warehouse_water_at=p_at,
  warehouse_water_percent=public.kq_warehouse_care_refill(p_water,p_target,p_served,p_area)
 WHERE id=p_run AND p_area>0 AND p_served>0 AND p_water<p_target
  AND (warehouse_water_at IS NULL OR warehouse_water_at<=p_at);$old$
 THEN RAISE EXCEPTION 'kq_bed_log_water_drift'; END IF;
 body:=replace(pg_get_functiondef(fn),'LANGUAGE sql','LANGUAGE plpgsql');
 EXECUTE replace(body,previous,$pre$
 DECLARE affected_user uuid; affected_zone text;
 BEGIN
 $pre$||rtrim(previous,E'; \r\n')||$post$
 RETURNING user_id,warehouse_zone_id INTO affected_user,affected_zone;
 IF FOUND AND EXISTS(SELECT FROM public.kq_living_beds b
    WHERE b.user_id=affected_user AND b.zone_id=affected_zone AND b.active_run=p_run) THEN
  PERFORM public.kq_bed_log_action(affected_user,affected_zone,'water','crop',p_at);
 END IF;
 END $post$);
END $apply$;

-- No new public RPC: the existing owner and zone filter is authoritative.
DO $apply$
DECLARE body text:=pg_get_functiondef('public.kq_living_bed_snapshot(uuid)'::regprocedure);
 needle text:=$s$'nitrogen',public.kq_bed_nitrogen(b,n.nutrients)$s$;
BEGIN
 IF length(body)-length(replace(body,needle,''))<>length(needle) THEN
  RAISE EXCEPTION 'kq_bed_log_snapshot_drift';
 END IF;
 EXECUTE replace(body,needle,needle||$s$,
   'timeline',coalesce((SELECT jsonb_build_object('events',t.events,'checkpoint',
     (t.events->-1)-ARRAY['kind','detail','count','from'])
    FROM public.kq_bed_timeline t WHERE t.user_id=b.user_id AND t.zone_id=b.zone_id),
    '{"events":[]}'::jsonb)$s$);
END $apply$;

REVOKE ALL ON FUNCTION public.kq_bed_log_count(jsonb),public.kq_bed_log_push(jsonb,jsonb),
 public.kq_bed_log_action(uuid,text,text,text,timestamptz),public.kq_bed_log_receipt(),
 public.kq_bed_log_cycle() FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
