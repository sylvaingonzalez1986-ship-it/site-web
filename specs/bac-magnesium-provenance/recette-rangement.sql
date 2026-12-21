-- Private rehearsal only. No Supabase migration, grants or backfill.
-- Tests stage a trusted harvest receipt here; never accept it from a player.
CREATE SCHEMA mg_game_trial;
REVOKE ALL ON SCHEMA mg_game_trial FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE mg_game_trial.receipt (
 user_id uuid NOT NULL, zone_id text NOT NULL, run_id uuid PRIMARY KEY,
 bed_cycle integer NOT NULL, points int NOT NULL CHECK(points>0),
 deadline timestamptz, disposition text NOT NULL DEFAULT 'awaiting'
  CHECK(disposition IN ('awaiting','kept','outside','released')),
 FOREIGN KEY (user_id,zone_id) REFERENCES public.kq_living_beds(user_id,zone_id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX mg_game_trial_live_receipt ON mg_game_trial.receipt(user_id,zone_id,bed_cycle);
REVOKE ALL ON TABLE mg_game_trial.receipt FROM PUBLIC,anon,authenticated,service_role;
-- Keep the real command's validation, ownership, revision and retry rules.
-- Read "cover" from the successful action, not the bed's previous cover:
-- a player can bag the new leaves even if old cover was already present.
CREATE FUNCTION mg_game_trial.tidy(p_user uuid,p_key uuid,p_command jsonb)
RETURNS jsonb LANGUAGE plpgsql SET search_path='' AS $$
DECLARE b public.kq_living_beds; result jsonb; was_replay boolean; keeps boolean;
BEGIN
 IF p_command->>'action' IS DISTINCT FROM 'bed-tidy'
   OR jsonb_typeof(p_command->'cover') IS DISTINCT FROM 'boolean'
 THEN RAISE EXCEPTION 'mg_game_trial_command'; END IF;
 keeps:=(p_command->>'cover')::boolean;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user::text,0));
 SELECT EXISTS(SELECT FROM public.kq_medium_receipts WHERE user_id=p_user AND request_key=p_key) INTO was_replay;
 SELECT * INTO b FROM public.kq_living_beds WHERE user_id=p_user AND zone_id=p_command->>'zoneId' FOR UPDATE;
 result:=public.rpc_kq_medium(p_user,p_key,p_command);
 IF NOT was_replay AND b.care_due AND b.residue_pending THEN
  UPDATE mg_game_trial.receipt SET disposition=CASE WHEN keeps THEN 'kept' ELSE 'outside' END,
    deadline=CASE WHEN keeps THEN public.kq_game_elapsed_deadline(public.fixture_storage_now(),
      86400,public.rpc_kq_game_clock_cutover()) END
  WHERE user_id=b.user_id AND zone_id=b.zone_id AND bed_cycle=b.cycles AND disposition='awaiting';
 END IF;
 RETURN result;
END $$;

-- Move back the exact, tagged part of the existing outgoing stock. Its
-- effective time goes into the game's own dated barrier for catch-up.
-- The old resource schema stays valid (no external credit is added).
CREATE FUNCTION mg_game_trial.advance(p_user uuid,p_zone text,p_until timestamptz)
RETURNS jsonb LANGUAGE plpgsql SET search_path='' AS $$
DECLARE b public.kq_living_beds; r mg_game_trial.receipt; j jsonb; points jsonb; fences jsonb;
BEGIN
 IF p_until IS NULL OR NOT isfinite(p_until) OR p_until>public.fixture_storage_now()
 THEN RAISE EXCEPTION 'mg_game_trial_clock'; END IF;
 SELECT * INTO STRICT b FROM public.kq_living_beds WHERE user_id=p_user AND zone_id=p_zone FOR UPDATE;
 j:=b.resource_ledger; fences:=b.companion_mineral_credit_fences;
 FOR r IN SELECT * FROM mg_game_trial.receipt WHERE user_id=p_user AND zone_id=p_zone
   AND disposition='kept' AND deadline<=p_until ORDER BY deadline,run_id FOR UPDATE
 LOOP
  IF (j#>>'{exports,mg}')::int<r.points OR b.companion_mineral_at>r.deadline
   THEN RAISE EXCEPTION 'mg_game_trial_order'; END IF;
  points:=jsonb_build_object('n',0,'p',0,'k',0,'mg',r.points);
  j:=j||jsonb_build_object('exports',public.kq_resource_add(j->'exports',points,-1),
                          'available',public.kq_resource_add(j->'available',points));
  fences:=public.kq_record_companion_mineral_credit_v1(fences,b.companion_mineral_at,r.deadline,points);
  UPDATE mg_game_trial.receipt SET disposition='released' WHERE run_id=r.run_id;
 END LOOP;
 IF j IS DISTINCT FROM b.resource_ledger THEN
  UPDATE public.kq_living_beds SET resource_ledger=j,companion_mineral_credit_fences=fences
  WHERE user_id=p_user AND zone_id=p_zone;
 END IF;
 RETURN public.kq_settle_rest_companion_minerals_v1(p_user,p_zone,p_until,12);
END $$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA mg_game_trial FROM PUBLIC,anon,authenticated,service_role;
