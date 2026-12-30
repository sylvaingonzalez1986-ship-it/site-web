BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='120s';

-- No backdated verdict, no stock restoration: any incoherent historic lock
-- aborts the whole cutover. These locks also serialize against old servers.
LOCK TABLE public.kq_random_battle_queue, public.kq_battles, public.kq_bot_battles,
 public.kq_flowers, public.kq_storage_lots, public.kq_individual_jury_receipts,
 public.kq_lot_league_entries, public.kq_lot_league_matches IN SHARE ROW EXCLUSIVE MODE;

CREATE TABLE IF NOT EXISTS public.kq_retired_flower_duel_releases (
 flower_id uuid PRIMARY KEY REFERENCES public.kq_flowers(id) ON DELETE CASCADE,
 owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 source text NOT NULL CHECK(source IN ('queue','battle')),
 legacy_battle_id uuid REFERENCES public.kq_battles(id),
 released_at timestamptz NOT NULL DEFAULT now(),
 CHECK ((source='battle')=(legacy_battle_id IS NOT NULL))
);
ALTER TABLE public.kq_retired_flower_duel_releases ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_retired_flower_duel_releases FROM PUBLIC,anon,authenticated,service_role;

CREATE TEMP TABLE kq_release_candidates ON COMMIT DROP AS
 SELECT q.flower_id,q.owner_id,'queue'::text AS source,NULL::uuid AS battle_id
 FROM public.kq_random_battle_queue q
 UNION ALL
 SELECT b.flower_one_id,b.player_one_id,'battle',b.id FROM public.kq_battles b WHERE b.status::text='locked'
 UNION ALL
 SELECT b.flower_two_id,b.player_two_id,'battle',b.id FROM public.kq_battles b WHERE b.status::text='locked';

DO $guard$
BEGIN
 IF EXISTS(SELECT 1 FROM kq_release_candidates GROUP BY flower_id HAVING count(*)<>1)
 OR EXISTS(SELECT 1 FROM kq_release_candidates c LEFT JOIN public.kq_flowers f ON f.id=c.flower_id
   LEFT JOIN public.kq_storage_lots s ON s.flower_id=c.flower_id
   WHERE f.id IS NULL OR f.owner_id IS DISTINCT FROM c.owner_id OR f.status::text<>'locked'
     OR f.burned_at IS NOT NULL OR f.locked_at IS NULL
     OR s.flower_id IS NULL OR s.user_id IS DISTINCT FROM c.owner_id
     OR (s.state->>'preJury') IS DISTINCT FROM 'true'
     OR jsonb_typeof(s.state->'capacity') IS DISTINCT FROM 'object'
     OR EXISTS(SELECT 1 FROM public.kq_individual_jury_receipts j WHERE j.flower_id=c.flower_id)
     OR EXISTS(SELECT 1 FROM public.kq_market_lots m WHERE m.flower_id=c.flower_id AND m.status::text<>'ready'))
 OR EXISTS(SELECT 1 FROM public.kq_flowers f WHERE f.status::text='locked'
   AND NOT EXISTS(SELECT 1 FROM kq_release_candidates c WHERE c.flower_id=f.id))
 OR EXISTS(SELECT 1 FROM public.kq_battles b WHERE b.status::text='locked' AND (b.verdict_at IS NOT NULL OR b.winner_id IS NOT NULL))
 THEN RAISE EXCEPTION 'kq_retired_duel_inconsistent_lock'; END IF;
END $guard$;

CREATE TEMP TABLE kq_release_storage_before ON COMMIT DROP AS
 SELECT s.* FROM public.kq_storage_lots s JOIN kq_release_candidates c ON c.flower_id=s.flower_id;
INSERT INTO public.kq_retired_flower_duel_releases(flower_id,owner_id,source,legacy_battle_id)
 SELECT flower_id,owner_id,source,battle_id FROM kq_release_candidates
 ON CONFLICT(flower_id) DO NOTHING;
UPDATE public.kq_battles b SET status='cancelled' WHERE b.status::text='locked';
DELETE FROM public.kq_random_battle_queue q USING kq_release_candidates c
 WHERE q.flower_id=c.flower_id AND q.owner_id=c.owner_id AND c.source='queue';
UPDATE public.kq_flowers f SET status='available',locked_at=NULL
 FROM kq_release_candidates c WHERE f.id=c.flower_id AND f.owner_id=c.owner_id AND f.status::text='locked';
DO $guard$
BEGIN
 IF EXISTS(SELECT 1 FROM kq_release_storage_before old LEFT JOIN public.kq_storage_lots new ON new.flower_id=old.flower_id
   WHERE to_jsonb(new) IS DISTINCT FROM to_jsonb(old))
 OR EXISTS(SELECT 1 FROM public.kq_random_battle_queue)
 OR EXISTS(SELECT 1 FROM public.kq_battles WHERE status::text='locked')
 OR EXISTS(SELECT 1 FROM public.kq_flowers WHERE status::text='locked')
 THEN RAISE EXCEPTION 'kq_retired_duel_release_incomplete'; END IF;
END $guard$;

-- Old admission may have frozen quality already. Accept that recorded evidence
-- ONLY for a proved released flower, and date its manual individual verdict
-- at the new gesture. No retroactive note or mission credit is created here.
DO $guard$
DECLARE body text:=pg_get_functiondef('public.rpc_kq_confirm_individual_jury(uuid,uuid)'::regprocedure);
 needle text:='OR lot.state ? ''juryApplied''';
 stamp text:='SELECT (state->''juryApplied''->>''at'')::timestamptz INTO judged FROM public.kq_storage_lots WHERE flower_id=p_flower_id;';
BEGIN
 IF strpos(body,'kq_retired_flower_duel_releases')=0 THEN
   IF (length(body)-length(replace(body,needle,'')))<>length(needle)
      OR (length(body)-length(replace(body,stamp,'')))<>length(stamp)
   THEN RAISE EXCEPTION 'kq_retired_duel_individual_anchor_missing'; END IF;
   body:=replace(body,needle,$replacement$OR (lot.state ? 'juryApplied' AND NOT EXISTS(
     SELECT 1 FROM public.kq_retired_flower_duel_releases r
     WHERE r.flower_id=p_flower_id AND r.owner_id=p_user_id))$replacement$);
   body:=replace(body,stamp,$replacement$SELECT CASE WHEN EXISTS(
     SELECT 1 FROM public.kq_retired_flower_duel_releases r WHERE r.flower_id=p_flower_id AND r.owner_id=p_user_id)
     THEN date_trunc('milliseconds',now()) ELSE (state->'juryApplied'->>'at')::timestamptz END
     INTO judged FROM public.kq_storage_lots WHERE flower_id=p_flower_id;$replacement$);
   EXECUTE body;
 END IF;
END $guard$;

-- The six historical mission codes/thresholds/claims stay intact. Count each
-- authenticated owner's distinct evaluated lot, old verdict or individual receipt.
DO $guard$
DECLARE body text:=pg_get_functiondef('public.kq_mission_metrics(uuid)'::regprocedure);
 needle text:='SELECT flower_two_id FROM public.kq_battles WHERE player_two_id=p_user AND status::TEXT=''verdict'' AND verdict_at IS NOT NULL';
BEGIN
 IF strpos(body,'kq_individual_jury_receipts')=0 THEN
   IF (length(body)-length(replace(body,needle,'')))<>length(needle)
   THEN RAISE EXCEPTION 'kq_retired_duel_mission_anchor_missing'; END IF;
   EXECUTE replace(body,needle,needle||$replacement$
   UNION
   SELECT flower_id FROM public.kq_individual_jury_receipts WHERE owner_id=p_user$replacement$);
 END IF;
END $guard$;

-- Guard in-flight old functions at the table boundary, even if an old server
-- passed its authorization check before the migration committed.
CREATE OR REPLACE FUNCTION public.kq_reject_retired_flower_duel() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
 RAISE EXCEPTION 'kq_flower_duels_retired' USING ERRCODE='P0001';
END $$;
REVOKE ALL ON FUNCTION public.kq_reject_retired_flower_duel() FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.kq_reject_retired_flower_status() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
 IF NEW.status::text IN ('locked','burned') AND (TG_OP='INSERT' OR OLD.status IS DISTINCT FROM NEW.status)
 THEN RAISE EXCEPTION 'kq_flower_duels_retired' USING ERRCODE='P0001'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.kq_reject_retired_flower_status() FROM PUBLIC,anon,authenticated,service_role;

DROP TRIGGER IF EXISTS kq_retired_flower_status ON public.kq_flowers;
CREATE TRIGGER kq_retired_flower_status BEFORE INSERT OR UPDATE OF status ON public.kq_flowers
 FOR EACH ROW EXECUTE FUNCTION public.kq_reject_retired_flower_status();
DROP TRIGGER IF EXISTS kq_retired_flower_battle ON public.kq_battles;
CREATE TRIGGER kq_retired_flower_battle BEFORE INSERT OR UPDATE OF status ON public.kq_battles
 FOR EACH ROW WHEN(NEW.status::text IN ('locked','verdict')) EXECUTE FUNCTION public.kq_reject_retired_flower_duel();
DROP TRIGGER IF EXISTS kq_retired_flower_bots ON public.kq_bot_battles;
CREATE TRIGGER kq_retired_flower_bots BEFORE INSERT ON public.kq_bot_battles
 FOR EACH ROW EXECUTE FUNCTION public.kq_reject_retired_flower_duel();
DROP TRIGGER IF EXISTS kq_retired_flower_queue ON public.kq_random_battle_queue;
CREATE TRIGGER kq_retired_flower_queue BEFORE INSERT OR UPDATE ON public.kq_random_battle_queue
 FOR EACH ROW EXECUTE FUNCTION public.kq_reject_retired_flower_duel();
DROP TRIGGER IF EXISTS kq_retired_lot_league_entries ON public.kq_lot_league_entries;
CREATE TRIGGER kq_retired_lot_league_entries BEFORE INSERT OR UPDATE ON public.kq_lot_league_entries
 FOR EACH ROW EXECUTE FUNCTION public.kq_reject_retired_flower_duel();
DROP TRIGGER IF EXISTS kq_retired_lot_league_matches ON public.kq_lot_league_matches;
CREATE TRIGGER kq_retired_lot_league_matches BEFORE INSERT OR UPDATE ON public.kq_lot_league_matches
 FOR EACH ROW EXECUTE FUNCTION public.kq_reject_retired_flower_duel();

REVOKE ALL ON FUNCTION public.rpc_kq_enqueue_random_battle(uuid,uuid),public.rpc_kq_poll_random_battle_queue(uuid,uuid),public.rpc_kq_leave_random_battle_queue(uuid,uuid),
 public.rpc_kq_lock_battle(uuid,uuid,integer),public.rpc_kq_lock_ranked_battle(uuid,uuid,uuid),
 public.rpc_kq_finalize_battle(uuid,jsonb,uuid),public.rpc_kq_finalize_battle_with_challenges(uuid,jsonb,uuid,uuid,date,text[]),
 public.rpc_kq_finalize_battle_for_both_players(uuid,jsonb,uuid,uuid,date,text[],date,text[]),
 public.rpc_kq_finalize_bot_battle(uuid,uuid,text,jsonb,integer,jsonb,text),
 public.rpc_kq_finalize_bot_battle_with_challenges(uuid,uuid,text,jsonb,integer,jsonb,text,date,text[]),
 public.rpc_kq_lot_league_freeze(),public.rpc_kq_lot_league_admit(integer),
 public.rpc_kq_lot_league_pending(integer),public.rpc_kq_lot_league_write(jsonb)
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
