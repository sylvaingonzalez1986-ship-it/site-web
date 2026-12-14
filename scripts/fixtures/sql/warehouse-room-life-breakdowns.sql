-- PGlite only. Record the service supplied between trusted edges, splitting at
-- each actual threshold and reallocating without the broken device immediately.
CREATE TABLE public.kq_room_life_lab_service_history (
 user_id uuid NOT NULL, since timestamptz NOT NULL, until_at timestamptz NOT NULL,
 service jsonb NOT NULL, PRIMARY KEY(user_id,since), CHECK (until_at>since)
);
ALTER TABLE public.kq_room_life_lab_service_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.kq_room_life_lab_service_history FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.kq_room_life_lab_operating_plan(who uuid,plan jsonb) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_set(plan,'{roomEquipment}',(
  SELECT coalesce(jsonb_agg(f ORDER BY ord),'[]'::jsonb)
  FROM jsonb_array_elements(coalesce(plan->'roomEquipment','[]')) WITH ORDINALITY AS item(f,ord)
  WHERE (public.kq_room_life_lab_view(who,f->>'assetId')->>'operational')::boolean IS TRUE
 ));
$$;

CREATE FUNCTION public.kq_room_life_lab_settle(who uuid,prior public.kq_room_life_lab_cursor,tick timestamptz) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE t timestamptz:=prior.since; stop_at timestamptz; candidate timestamptz; plan jsonb; alloc jsonb;
 f jsonb; remaining numeric; started timestamptz; policy timestamptz:=public.rpc_kq_game_clock_cutover();
BEGIN
 IF tick<prior.since THEN RAISE EXCEPTION 'room_life_transition_out_of_order'; END IF;
 IF cardinality(prior.zones)=0 THEN RETURN; END IF;
 WHILE t<tick LOOP
   plan:=public.kq_room_life_lab_operating_plan(who,prior.plan);
   alloc:=public.kq_room_life_lab_allocation(plan);
   stop_at:=tick;
   FOR f IN SELECT value FROM jsonb_array_elements(plan->'roomEquipment')
       WHERE alloc#>ARRAY['cellsByFixture',value->>'id'] ?| prior.zones LOOP
     SELECT l.usable_seconds-coalesce((SELECT sum(public.kq_game_elapsed_seconds(lower(r),upper(r),policy))
                FROM unnest(l.used_ranges) r),0),greatest(t,l.enrolled_at,l.repaired_at)
     INTO STRICT remaining,started
     FROM public.kq_room_life_lab l WHERE l.user_id=who AND l.asset_id=f->>'assetId';
     IF public.kq_game_elapsed_seconds(started,tick,policy)>=remaining THEN
       -- The existing inverse rounds forward at the speed change; guard against
       -- a sub-microsecond inversion rounding down before the threshold.
       candidate:=public.kq_game_elapsed_deadline(started,remaining,policy);
       IF public.kq_game_elapsed_seconds(started,candidate,policy)<remaining THEN
         candidate:=candidate+interval '1 microsecond';
       END IF;
       stop_at:=least(stop_at,candidate);
     END IF;
   END LOOP;
   IF stop_at<=t THEN RAISE EXCEPTION 'room_life_transition_not_advancing'; END IF;
   INSERT INTO public.kq_room_life_lab_service_history VALUES(who,t,stop_at,alloc->'service');
   PERFORM public.kq_room_life_lab_close_segment(who,gen_random_uuid(),plan,prior.zones,t,stop_at);
   t:=stop_at;
 END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.kq_room_life_lab_operating_plan(uuid,jsonb),
 public.kq_room_life_lab_settle(uuid,public.kq_room_life_lab_cursor,timestamptz) FROM PUBLIC,anon,authenticated,service_role;

CREATE TABLE public.kq_room_life_lab_repair_actions(
 user_id uuid NOT NULL, request_key uuid NOT NULL, expected integer NOT NULL, asset_id text NOT NULL,
 receipt jsonb NOT NULL, PRIMARY KEY(user_id,request_key)
);
ALTER TABLE public.kq_room_life_lab_repair_actions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.kq_room_life_lab_repair_actions FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.kq_room_life_lab_repair_action(who uuid,wanted text,expected_rev integer,key uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE prev public.kq_room_life_lab_repair_actions%ROWTYPE; tick timestamptz; rev integer; result jsonb;
BEGIN
 IF key IS NULL OR expected_rev IS NULL THEN RAISE EXCEPTION 'room_life_repair_invalid'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||who::text,0));
 SELECT * INTO prev FROM public.kq_room_life_lab_repair_actions WHERE user_id=who AND request_key=key;
 IF FOUND THEN
   IF (prev.asset_id,prev.expected) IS DISTINCT FROM (wanted,expected_rev) THEN RAISE EXCEPTION 'room_life_repair_mismatch'; END IF;
   RETURN prev.receipt||'{"replayed":true}'::jsonb;
 END IF;
 IF NOT EXISTS(SELECT FROM public.arena_chanvrier_profiles WHERE user_id=who AND strength='handyperson')
 THEN RAISE EXCEPTION 'room_life_handyperson_required'; END IF;
 SELECT revision INTO rev FROM public.kq_room_life_lab WHERE user_id=who AND asset_id=wanted;
 IF rev IS DISTINCT FROM expected_rev THEN RAISE EXCEPTION 'room_life_state_changed'; END IF;
 SELECT at INTO STRICT tick FROM public.kq_room_life_lab_clock;
 PERFORM public.kq_room_life_lab_game_edge(who);
 SELECT revision INTO rev FROM public.kq_room_life_lab WHERE user_id=who AND asset_id=wanted;
 result:=public.kq_room_life_lab_repair(who,wanted,rev,key,tick);
 PERFORM public.kq_room_life_lab_game_edge(who); -- same instant: rebuild coverage, no extra wear
 INSERT INTO public.kq_room_life_lab_repair_actions VALUES(who,key,expected_rev,wanted,result);
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.kq_room_life_lab_repair_action(uuid,text,integer,uuid) FROM PUBLIC,anon,authenticated,service_role;

-- Read-only view for an ongoing service period. This changes neither time nor data.
CREATE FUNCTION public.kq_room_life_lab_live_view(who uuid,wanted text,tick timestamptz) RETURNS jsonb
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT jsonb_build_object('assetId',wanted,'usedSeconds',least(life.usable_seconds,totals.used),
  'remainingSeconds',greatest(0,life.usable_seconds-totals.used),'operational',totals.used<life.usable_seconds,
  'usableSeconds',life.usable_seconds,'revision',life.revision)
 FROM public.kq_room_life_lab life
 LEFT JOIN public.kq_room_life_lab_cursor c ON c.user_id=life.user_id
 CROSS JOIN LATERAL (
   SELECT greatest(c.since,life.enrolled_at,life.repaired_at) AS active_since,
    EXISTS(SELECT FROM jsonb_array_elements(public.kq_room_life_lab_operating_plan(who,c.plan)->'roomEquipment') f
           WHERE f->>'assetId'=wanted
           AND public.kq_room_life_lab_allocation(public.kq_room_life_lab_operating_plan(who,c.plan))#>ARRAY['cellsByFixture',f->>'id'] ?| c.zones) AS working
 ) active
 CROSS JOIN LATERAL (
   SELECT floor(coalesce(sum(public.kq_game_elapsed_seconds(lower(t),upper(t),public.rpc_kq_game_clock_cutover())),0))::bigint AS used
   FROM unnest(life.used_ranges+CASE WHEN active.working AND tick>active.active_since AND isfinite(tick)
       THEN tstzmultirange(tstzrange(active.active_since,tick,'[)')) ELSE '{}'::tstzmultirange END) t
 ) totals
 WHERE life.user_id=who AND life.asset_id=wanted;
$$;
REVOKE ALL ON FUNCTION public.kq_room_life_lab_live_view(uuid,text,timestamptz) FROM PUBLIC,anon,authenticated,service_role;
