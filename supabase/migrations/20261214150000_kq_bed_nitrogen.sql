BEGIN;
SET LOCAL lock_timeout='5s';

-- Fictional points per unit of planted surface, NOT measured N or a yield buff.
-- The old cumulative N/P/K counters remain historical, never a spendable grant.
-- Only a freshly placed eligible layer starts accruing. Residues already have
-- their own bed-recycle conversion; counting them here would pay twice.
ALTER TABLE public.kq_living_beds
 ADD COLUMN nitrogen_tracking boolean NOT NULL DEFAULT false,
 ADD COLUMN nitrogen_sealed bigint NOT NULL DEFAULT 0 CHECK(nitrogen_sealed BETWEEN 0 AND 9007199254740985),
 ADD COLUMN nitrogen_floor smallint NOT NULL DEFAULT 0 CHECK(nitrogen_floor BETWEEN 0 AND 6),
 ADD COLUMN nitrogen_absorbed bigint NOT NULL DEFAULT 0,
 ADD COLUMN nitrogen_last_saved boolean NOT NULL DEFAULT false,
 ADD CONSTRAINT kq_bed_n_balance CHECK(nitrogen_absorbed BETWEEN 0 AND nitrogen_sealed+nitrogen_floor
   AND (nitrogen_tracking OR nitrogen_floor=0));
ALTER TABLE public.kq_bed_habitat_history
 ADD COLUMN nitrogen_cut_run uuid,
 ADD COLUMN nitrogen_cut_total bigint;

-- Same layer projection as the player's existing N/P/K breakdown. The floor
-- remembers the fraction already recognised on a successful crop release.
CREATE FUNCTION public.kq_bed_nitrogen(b public.kq_living_beds,nutrients jsonb)
RETURNS jsonb LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 SELECT jsonb_build_object('released',q.total,'available',q.total-b.nitrogen_absorbed,
  'absorbed',b.nitrogen_absorbed,'threshold',12,'lastSaved',b.nitrogen_last_saved,'tracking',b.nitrogen_tracking)
 FROM (SELECT b.nitrogen_sealed+CASE WHEN b.nitrogen_tracking THEN
    greatest(b.nitrogen_floor,coalesce((nutrients#>>'{layer,released,n}')::int,0)) ELSE 0 END AS total) q
$$;

-- Freeze at the real resolved harvest, BEFORE time at rest or a later cover
-- can affect the decision. Read the just-written ecological checkpoint, not a
-- predicted value from the client. No charge until the bed is actually freed.
CREATE FUNCTION public.kq_bed_nitrogen_at_cut() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE b public.kq_living_beds%rowtype; account jsonb;
BEGIN
 IF NOT NEW.flower_tracked OR NEW.flower_fit<8 THEN RETURN NULL; END IF;
 SELECT bed.* INTO b FROM public.kq_living_beds bed
 JOIN public.kq_runs r ON r.id=bed.active_run AND r.user_id=bed.user_id AND r.warehouse_zone_id=bed.zone_id
 WHERE bed.user_id=NEW.user_id AND bed.zone_id=NEW.zone_id AND bed.active_run=NEW.run_id
  AND bed.reserve BETWEEN 1 AND 2 AND bed.feed_ready_at IS NULL
  AND r.status='active' AND r.campaign_id IS NULL AND r.state->>'rulesVersion'='3'
  AND r.state->>'stageIndex'='4' AND r.state->>'phase'='resolved'
  AND r.state->>'cultureDead' IS DISTINCT FROM 'true';
 IF NOT FOUND THEN RETURN NULL; END IF;
 account:=public.kq_bed_nitrogen(b,public.kq_bed_mulch_nutrients(b,NEW.closed_at));
 IF (account->>'available')::bigint >= (account->>'threshold')::int THEN
  -- Same history row already locked. This UPDATE does not touch closed_at.
  UPDATE public.kq_bed_habitat_history
   SET nitrogen_cut_run=NEW.run_id,nitrogen_cut_total=(account->>'released')::bigint
   WHERE user_id=NEW.user_id AND zone_id=NEW.zone_id AND run_id=NEW.run_id;
 END IF;
 RETURN NULL;
END $$;
CREATE TRIGGER kq_bed_nitrogen_at_cut AFTER UPDATE OF closed_at ON public.kq_bed_habitat_history
 FOR EACH ROW WHEN(OLD.closed_at IS NULL AND NEW.closed_at IS NOT NULL)
 EXECUTE FUNCTION public.kq_bed_nitrogen_at_cut();

-- Same atomic row transition and owner/run checks as the existing release.
-- A second completion, another zone, a cancellation or a deletion cannot pay.
-- Run after kq_zzzz_mulch_nutrient_checkpoint, reusing its exact integer delta.
CREATE FUNCTION public.kq_bed_nitrogen_settle() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE frozen bigint; cost int; delta int;
BEGIN
 IF TG_OP='INSERT' THEN
  NEW.nitrogen_tracking:=coalesce(NEW.mulch_code IN ('leaves','straw','chips'),false);
  RETURN NEW;
 END IF;
 IF (NEW.mulch_code,NEW.mulch_since) IS DISTINCT FROM (OLD.mulch_code,OLD.mulch_since) THEN
  IF OLD.nitrogen_tracking THEN
   delta:=NEW.mulch_n_returned-OLD.mulch_n_returned;
   NEW.nitrogen_sealed:=OLD.nitrogen_sealed+greatest(OLD.nitrogen_floor,delta);
  END IF;
  NEW.nitrogen_floor:=0;
  NEW.nitrogen_tracking:=coalesce(NEW.mulch_code IN ('leaves','straw','chips'),false);
 END IF;
 IF OLD.active_run IS NULL OR NEW.active_run IS NOT NULL THEN RETURN NEW; END IF;
 IF NEW.cycles<>OLD.cycles+1 OR NOT NEW.residue_pending THEN RETURN NEW; END IF;
 NEW.nitrogen_last_saved:=false;
 IF OLD.reserve NOT BETWEEN 1 AND 2 OR NEW.reserve<>OLD.reserve-1 THEN RETURN NEW; END IF;
 SELECT h.nitrogen_cut_total INTO frozen FROM public.kq_bed_habitat_history h
  WHERE h.user_id=OLD.user_id AND h.zone_id=OLD.zone_id
   AND h.run_id=OLD.active_run AND h.nitrogen_cut_run=h.run_id AND h.closed_at IS NOT NULL;
 cost:=(public.kq_bed_nitrogen(OLD,'{}')->>'threshold')::int;
 IF frozen IS NOT NULL AND frozen-OLD.nitrogen_absorbed>=cost THEN
  NEW.nitrogen_floor:=greatest(NEW.nitrogen_floor,frozen-NEW.nitrogen_sealed);
  NEW.nitrogen_absorbed:=OLD.nitrogen_absorbed+cost;
  NEW.nitrogen_last_saved:=true;
  NEW.reserve:=OLD.reserve; -- replace one normal debit, never raise the reserve
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_zzzzz_nitrogen_settle BEFORE INSERT OR UPDATE OF active_run,mulch_code,mulch_since
 ON public.kq_living_beds FOR EACH ROW EXECUTE FUNCTION public.kq_bed_nitrogen_settle();

-- Reuse the snapshot's actual clock (production or isolated test clock).
-- A lateral barrier prevents a second potentially long offline projection.
DO $apply$
DECLARE body text; needle text; ending text; expr text;
BEGIN
 body:=pg_get_functiondef('public.kq_living_bed_snapshot(uuid)'::regprocedure);
 needle:=split_part(split_part(body,'''mulchNutrients'',',2),','||chr(10),1);
 IF needle<>'public.kq_bed_mulch_nutrients(b,statement_timestamp())' THEN
  RAISE EXCEPTION 'kq_nitrogen_snapshot_clock_drift';
 END IF;
 ending:='FROM public.kq_living_beds b WHERE b.user_id=p_user';
 IF length(body)-length(replace(body,needle,''))<>length(needle)
  OR length(body)-length(replace(body,ending,''))<>length(ending) THEN
  RAISE EXCEPTION 'kq_nitrogen_snapshot_drift';
 END IF;
 expr:='FROM public.kq_living_beds b CROSS JOIN LATERAL (SELECT '||needle||' AS nutrients OFFSET 0) n WHERE b.user_id=p_user';
 EXECUTE replace(replace(body,needle,$s$n.nutrients,'nitrogen',public.kq_bed_nitrogen(b,n.nutrients)$s$),ending,expr);
END $apply$;
REVOKE ALL ON FUNCTION public.kq_bed_nitrogen(public.kq_living_beds,jsonb),
 public.kq_bed_nitrogen_at_cut(),public.kq_bed_nitrogen_settle() FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
