-- Isolated lifecycle candidate. Load only in PGlite; deliberately not an active migration.
-- Input timestamps are authoritative service boundaries once the game events are wired.
-- Model lifespan is supplied by the isolated fixture, not a balance value for the game.
CREATE TABLE public.kq_room_life_lab (
 user_id uuid NOT NULL, asset_id text NOT NULL, code text NOT NULL,
 usable_seconds integer NOT NULL CHECK(usable_seconds > 0),
 enrolled_at timestamptz NOT NULL, repaired_at timestamptz,
 used_ranges tstzmultirange NOT NULL DEFAULT '{}'::tstzmultirange,
 revision integer NOT NULL DEFAULT 0,
 PRIMARY KEY(user_id,asset_id)
);
CREATE TABLE public.kq_room_life_lab_events (
 user_id uuid NOT NULL, asset_id text NOT NULL, event_id uuid NOT NULL,
 used_range tstzrange NOT NULL CHECK(NOT isempty(used_range)),
 PRIMARY KEY(user_id,asset_id,event_id),
 FOREIGN KEY(user_id,asset_id) REFERENCES public.kq_room_life_lab(user_id,asset_id)
);
CREATE TABLE public.kq_room_life_lab_repairs (
 user_id uuid NOT NULL, request_key uuid NOT NULL, request jsonb NOT NULL,
 receipt jsonb NOT NULL, PRIMARY KEY(user_id,request_key)
);
ALTER TABLE public.kq_room_life_lab ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kq_room_life_lab_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kq_room_life_lab_repairs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.kq_room_life_lab,public.kq_room_life_lab_events,public.kq_room_life_lab_repairs FROM PUBLIC,anon,authenticated,service_role;

-- Resolve only individually owned, currently installed machines. Never repair by code alone.
CREATE FUNCTION public.kq_room_life_lab_asset(who uuid, wanted text) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT a FROM public.kq_warehouse_layouts w
 CROSS JOIN LATERAL jsonb_array_elements(coalesce(w.culture_assets,'[]'::jsonb)) a
 WHERE w.user_id=who AND a->>'id'=wanted AND a->>'kind'='option' AND a->'zoneId'='null'::jsonb
  AND a->'quantity'='1'::jsonb AND public.kq_warehouse_zone_unit(a->>'code') IS NOT NULL
  AND (SELECT count(*) FROM jsonb_array_elements(coalesce(w.state->'roomEquipment','[]'::jsonb)) f
       WHERE f->>'assetId'=wanted AND f->>'code'=a->>'code')=1
$$;

CREATE FUNCTION public.kq_room_life_lab_view(who uuid, wanted text) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_build_object('assetId',asset_id,'revision',revision,'usedSeconds',least(usable_seconds,used),
  'remainingSeconds',greatest(0,usable_seconds-used),'operational',used<usable_seconds,'usableSeconds',usable_seconds,
  'repairedAt',repaired_at)
 FROM public.kq_room_life_lab
 CROSS JOIN LATERAL (SELECT floor(coalesce(sum(public.kq_game_elapsed_seconds(lower(t),upper(t),public.rpc_kq_game_clock_cutover())),0))::bigint AS used FROM unnest(used_ranges) t) totals
 WHERE user_id=who AND asset_id=wanted;
$$;

-- Private entry point for authoritative game events. No execute grant to API roles.
-- Each event is immutable; its contribution is the union, even with overlapping or delayed events.
CREATE FUNCTION public.kq_room_life_lab_use(who uuid, wanted text, event uuid, begins timestamptz, ends timestamptz) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE life public.kq_room_life_lab%ROWTYPE; event_range tstzrange; prior tstzrange;
 effective tstzrange; merged tstzmultirange; cutoff timestamptz;
BEGIN
 IF event IS NULL OR begins IS NULL OR ends IS NULL OR NOT isfinite(begins) OR NOT isfinite(ends) OR ends<=begins
 THEN RAISE EXCEPTION 'room_life_interval_invalid'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||who::text,0));
 SELECT * INTO life FROM public.kq_room_life_lab WHERE user_id=who AND asset_id=wanted FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'room_life_unknown'; END IF;
 event_range:=tstzrange(begins,ends,'[)');
 SELECT used_range INTO prior FROM public.kq_room_life_lab_events WHERE user_id=who AND asset_id=wanted AND event_id=event;
 IF FOUND THEN
  IF prior IS DISTINCT FROM event_range THEN RAISE EXCEPTION 'room_life_event_mismatch'; END IF;
  RETURN public.kq_room_life_lab_view(who,wanted);
 END IF;
 -- This lab tracks only units actually enrolled. The game adapter still must identify
 -- and close the real service intervals before storing or moving a fixture.
 INSERT INTO public.kq_room_life_lab_events VALUES(who,wanted,event,event_range);
 cutoff:=greatest(life.enrolled_at,life.repaired_at);
 IF ends<=cutoff THEN RETURN public.kq_room_life_lab_view(who,wanted); END IF;
 effective:=tstzrange(greatest(begins,cutoff),ends,'[)');
 merged:=life.used_ranges+tstzmultirange(effective);
 IF merged IS DISTINCT FROM life.used_ranges THEN
  UPDATE public.kq_room_life_lab SET used_ranges=merged,revision=revision+1 WHERE user_id=who AND asset_id=wanted;
 END IF;
 RETURN public.kq_room_life_lab_view(who,wanted);
END $$;

CREATE FUNCTION public.kq_room_life_lab_repair(who uuid,wanted text,expected integer,request_key_in uuid,game_at timestamptz) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE req jsonb; existing public.kq_room_life_lab_repairs%ROWTYPE; life public.kq_room_life_lab%ROWTYPE; receipt jsonb;
BEGIN
 IF request_key_in IS NULL OR expected IS NULL OR game_at IS NULL OR NOT isfinite(game_at) THEN RAISE EXCEPTION 'room_life_repair_invalid'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||who::text,0));
 req:=jsonb_build_object('assetId',wanted,'revision',expected);
 SELECT * INTO existing FROM public.kq_room_life_lab_repairs WHERE user_id=who AND request_key=request_key_in;
 IF FOUND THEN
   IF existing.request IS DISTINCT FROM req THEN RAISE EXCEPTION 'room_life_repair_mismatch'; END IF;
   RETURN existing.receipt||'{"replayed":true}'::jsonb;
 END IF;
 IF public.kq_room_life_lab_asset(who,wanted) IS NULL THEN RAISE EXCEPTION 'room_life_machine_unavailable'; END IF;
 IF NOT EXISTS(SELECT FROM public.arena_chanvrier_profiles WHERE user_id=who AND strength='handyperson')
 THEN RAISE EXCEPTION 'room_life_handyperson_required'; END IF;
 SELECT * INTO life FROM public.kq_room_life_lab WHERE user_id=who AND asset_id=wanted FOR UPDATE;
 IF NOT FOUND OR life.revision<>expected OR game_at<greatest(life.enrolled_at,life.repaired_at)
 OR EXISTS(SELECT FROM unnest(life.used_ranges) t WHERE upper(t)>game_at) THEN RAISE EXCEPTION 'room_life_state_changed'; END IF;
 IF (public.kq_room_life_lab_view(who,wanted)->>'operational')::boolean THEN RAISE EXCEPTION 'room_life_still_operational'; END IF;
 UPDATE public.kq_room_life_lab SET used_ranges='{}',repaired_at=game_at,revision=revision+1
  WHERE user_id=who AND asset_id=wanted;
 receipt:=public.kq_room_life_lab_view(who,wanted)||'{"paidCents":0,"replayed":false}'::jsonb;
 INSERT INTO public.kq_room_life_lab_repairs VALUES(who,request_key_in,req,receipt);
 RETURN receipt;
END $$;
REVOKE ALL ON FUNCTION public.kq_room_life_lab_asset(uuid,text),public.kq_room_life_lab_view(uuid,text),
 public.kq_room_life_lab_use(uuid,text,uuid,timestamptz,timestamptz),
 public.kq_room_life_lab_repair(uuid,text,integer,uuid,timestamptz) FROM PUBLIC,anon,authenticated,service_role;

-- Private service witness: return only the effect projection; never replace the
-- saved floor or use this filtered copy to validate occupancy or sell equipment.
CREATE FUNCTION public.kq_room_life_lab_service(who uuid,plan jsonb) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT public.kq_warehouse_room_equipment_service(jsonb_set(plan,ARRAY['roomEquipment'],(
  SELECT coalesce(jsonb_agg(f ORDER BY ord),'[]'::jsonb)
  FROM jsonb_array_elements(coalesce(plan->'roomEquipment','[]'::jsonb)) WITH ORDINALITY AS item(f,ord)
  WHERE coalesce((public.kq_room_life_lab_view(who,f->>'assetId')->>'operational')::boolean,true)
 )))
$$;
REVOKE ALL ON FUNCTION public.kq_room_life_lab_service(uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;

-- Lab only: close a stable service segment measured between two trusted game
-- transitions, never between two screen visits. Active zones are captured at
-- the beginning of that segment from the run rows and never supplied by a player.
CREATE FUNCTION public.kq_room_life_lab_close_segment(who uuid, event uuid, snapshot jsonb, active_zones text[], begins timestamptz, ends timestamptz)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE item jsonb; cell_map jsonb; results jsonb:='{}';
BEGIN
 IF event IS NULL OR begins IS NULL OR ends IS NULL OR NOT isfinite(begins) OR NOT isfinite(ends) OR ends<=begins
 THEN RAISE EXCEPTION 'room_life_interval_invalid'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||who::text,0));
 -- Exact replay before recalculating capability: another transition may have
 -- broken or repaired one of the machines since this event was committed.
 INSERT INTO public.kq_room_life_lab_segments(user_id,event_id,descriptor)
 VALUES (who,event,jsonb_build_array(snapshot,to_jsonb(active_zones),begins,ends)) ON CONFLICT DO NOTHING;
 IF NOT FOUND THEN
   SELECT receipt INTO results FROM public.kq_room_life_lab_segments
    WHERE user_id=who AND event_id=event AND descriptor=jsonb_build_array(snapshot,to_jsonb(active_zones),begins,ends);
   IF NOT FOUND THEN RAISE EXCEPTION 'room_life_event_mismatch'; END IF;
   RETURN results;
 END IF;
 cell_map:=public.kq_room_life_lab_allocation(snapshot)->'cellsByFixture';
 FOR item IN SELECT f FROM jsonb_array_elements(coalesce(snapshot->'roomEquipment','[]')) f
  WHERE cell_map->(f->>'id') ?| active_zones
 LOOP
   -- Segment capture excludes machines already broken (geometry still remains
   -- in the saved plan). Refuse a missing or mismatched enrollment rather than
   -- crediting a different or shared reserve unit.
   IF NOT EXISTS (SELECT FROM public.kq_room_life_lab l WHERE l.user_id=who AND l.asset_id=item->>'assetId' AND l.code=item->>'code')
   THEN RAISE EXCEPTION 'room_life_unknown'; END IF;
   results:=results||jsonb_build_object(item->>'assetId',
       public.kq_room_life_lab_use(who,item->>'assetId',event,begins,ends));
 END LOOP;
 UPDATE public.kq_room_life_lab_segments SET receipt=results WHERE user_id=who AND event_id=event;
 RETURN results;
END $$;
CREATE TABLE public.kq_room_life_lab_segments (
 user_id uuid NOT NULL, event_id uuid NOT NULL, descriptor jsonb NOT NULL,
 receipt jsonb, PRIMARY KEY(user_id,event_id)
);
ALTER TABLE public.kq_room_life_lab_segments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.kq_room_life_lab_segments FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.kq_room_life_lab_close_segment(uuid,uuid,jsonb,text[],timestamptz,timestamptz),
 public.kq_room_life_lab_allocation(jsonb) FROM PUBLIC,anon,authenticated,service_role;

-- Only this enrollment path represents a candidate game balance. Tests of
-- boundary algorithms may insert shorter explicit budget rows to model failure.
CREATE FUNCTION public.kq_room_life_lab_enroll(who uuid,wanted text,installed_at timestamptz,requested_days int DEFAULT 730)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE owned jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||who::text,0));
 owned:=public.kq_room_life_lab_asset(who,wanted);
 IF owned IS NULL OR installed_at IS NULL OR NOT isfinite(installed_at)
 THEN RAISE EXCEPTION 'room_life_machine_unavailable'; END IF;
 INSERT INTO public.kq_room_life_lab(user_id,asset_id,code,usable_seconds,enrolled_at)
 VALUES(who,wanted,owned->>'code',greatest(730,least(10000,coalesce(requested_days,730)))*14400,installed_at)
 ON CONFLICT (user_id,asset_id) DO NOTHING;
 RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.kq_room_life_lab_enroll(uuid,text,timestamptz,integer) FROM PUBLIC,anon,authenticated,service_role;
