BEGIN;
SET LOCAL lock_timeout='5s';

CREATE TABLE public.kq_bed_magnesium_residue_receipts (
 run_id uuid PRIMARY KEY,
 user_id uuid NOT NULL,
 zone_id text NOT NULL,
 bed_cycle integer NOT NULL CHECK(bed_cycle>0),
 points integer NOT NULL CHECK(points>0),
 deadline timestamptz,
 disposition text NOT NULL DEFAULT 'awaiting'
  CHECK(disposition IN ('awaiting','kept','outside','released')),
 UNIQUE(user_id,zone_id,bed_cycle),
 FOREIGN KEY(user_id,zone_id) REFERENCES public.kq_living_beds(user_id,zone_id) ON DELETE CASCADE
);
ALTER TABLE public.kq_bed_magnesium_residue_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_bed_magnesium_residue_receipts FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.kq_capture_bed_magnesium_residue(p_run uuid,p_user uuid,p_zone text,p_tissues jsonb)
RETURNS void LANGUAGE plpgsql SET search_path='' AS $$
DECLARE b public.kq_living_beds; leaves integer; weight integer; points integer;
BEGIN
 IF jsonb_typeof(p_tissues) IS DISTINCT FROM 'object'
  OR p_tissues->'version' IS DISTINCT FROM '1'
  OR coalesce(p_tissues->>'leaves','') !~ '^[0-9]{1,4}$'
  OR coalesce(p_tissues->>'total','') !~ '^[0-9]{1,4}$'
 THEN RETURN; END IF;
 leaves:=(p_tissues->>'leaves')::int; weight:=(p_tissues->>'total')::int;
 IF leaves=0 OR leaves>=weight THEN RETURN; END IF;
 SELECT * INTO b FROM public.kq_living_beds WHERE user_id=p_user AND zone_id=p_zone AND active_run=p_run
  AND companion_mineral_at IS NOT NULL AND companion_state IS NOT NULL FOR UPDATE;
 IF NOT FOUND THEN RETURN; END IF;
 points:=((b.resource_ledger#>>'{plant,mg}')::bigint*leaves/weight)::integer;
 IF points>0 THEN
  INSERT INTO public.kq_bed_magnesium_residue_receipts(run_id,user_id,zone_id,bed_cycle,points)
   VALUES(p_run,p_user,p_zone,b.cycles+1,points) ON CONFLICT(run_id) DO NOTHING;
 END IF;
END $$;

CREATE FUNCTION public.kq_release_due_bed_magnesium_residues(p_user uuid,p_zone text,p_at timestamptz)
RETURNS void LANGUAGE plpgsql SET search_path='' AS $$
DECLARE b public.kq_living_beds; r public.kq_bed_magnesium_residue_receipts; j jsonb; delta jsonb; fences jsonb;
BEGIN
 IF NOT EXISTS(SELECT FROM public.kq_bed_magnesium_residue_receipts WHERE user_id=p_user AND zone_id=p_zone
  AND disposition='kept' AND deadline<=p_at) THEN RETURN; END IF;
 SELECT * INTO b FROM public.kq_living_beds WHERE user_id=p_user AND zone_id=p_zone FOR UPDATE;
 IF NOT FOUND THEN RETURN; END IF;
 j:=b.resource_ledger; fences:=b.companion_mineral_credit_fences;
 FOR r IN SELECT * FROM public.kq_bed_magnesium_residue_receipts WHERE user_id=p_user AND zone_id=p_zone
  AND disposition='kept' AND deadline<=p_at ORDER BY deadline,run_id FOR UPDATE
 LOOP
  IF (j#>>'{exports,mg}')::bigint<r.points OR b.companion_mineral_at>r.deadline
   THEN RAISE EXCEPTION 'kq_mg_residue_order'; END IF;
  delta:=jsonb_build_object('n',0,'p',0,'k',0,'mg',r.points);
  j:=j||jsonb_build_object('exports',public.kq_resource_add(j->'exports',delta,-1),
                          'available',public.kq_resource_add(j->'available',delta));
  fences:=public.kq_record_companion_mineral_credit_v1(fences,b.companion_mineral_at,r.deadline,delta);
  UPDATE public.kq_bed_magnesium_residue_receipts SET disposition='released' WHERE run_id=r.run_id;
 END LOOP;
 IF j IS DISTINCT FROM b.resource_ledger THEN
  UPDATE public.kq_living_beds SET resource_ledger=j,companion_mineral_credit_fences=fences
  WHERE user_id=p_user AND zone_id=p_zone;
 END IF;
END $$;

-- The existing dryer trigger gates allocation on a valid booked slot. Keep
-- the marker server-only and do not persist it in the player's run state.
DO $apply$
DECLARE fn regprocedure; def text; needle text; replacement text;
BEGIN
 FOR fn,needle,replacement IN SELECT * FROM (VALUES
 ('public.kq_release_living_bed_at_dryer()'::regprocedure,
  $a$BEGIN
 -- Never accept a release flag$a$,
  $b$DECLARE tissues jsonb:=NEW.state->'mgResidueCandidate';
BEGIN
 NEW.state:=NEW.state-'mgResidueCandidate';
 -- Never accept a release flag$b$),
 ('public.kq_release_living_bed_at_dryer()'::regprocedure,
  $a$ UPDATE public.kq_living_beds SET active_run=NULL,care_due=true,residue_pending=true,$a$,
  $b$ PERFORM public.kq_capture_bed_magnesium_residue(OLD.id,OLD.user_id,OLD.warehouse_zone_id,tissues);
 UPDATE public.kq_living_beds SET active_run=NULL,care_due=true,residue_pending=true,$b$),
 ('public.kq_settle_companion_minerals_v1(uuid,text,timestamptz,integer,uuid)'::regprocedure,
  $a$ j:=b.resource_ledger;$a$,
  $b$ PERFORM public.kq_release_due_bed_magnesium_residues(p_user,p_zone,p_until);
 SELECT * INTO STRICT b FROM public.kq_living_beds WHERE user_id=p_user AND zone_id=p_zone;
 j:=b.resource_ledger;$b$)
 ) changes(fn,needle,replacement)
 LOOP
  def:=pg_get_functiondef(fn);
  IF length(def)-length(replace(def,needle,''))<>length(needle)
   THEN RAISE EXCEPTION 'kq_mg_residue_definition_drift: %',fn; END IF;
  EXECUTE replace(def,needle,replacement);
 END LOOP;
END $apply$;

ALTER FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) RENAME TO kq_medium_before_mg_residues;
CREATE FUNCTION public.rpc_kq_medium(p_user_id uuid,p_request_key uuid,p_command jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE b public.kq_living_beds; result jsonb; replay boolean; compost_deadline timestamptz;
 act text:=p_command->>'action'; zone text:=p_command->>'zoneId'; action_at timestamptz;
BEGIN
 IF act IS NULL OR act NOT IN ('bed-tidy','bed-mulch-remove','bed-recycle') OR NOT EXISTS(
   SELECT FROM public.kq_bed_magnesium_residue_receipts WHERE user_id=p_user_id AND zone_id=zone
    AND disposition IN ('awaiting','kept')) THEN
  RETURN public.kq_medium_before_mg_residues(p_user_id,p_request_key,p_command);
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 SELECT EXISTS(SELECT FROM public.kq_medium_receipts WHERE user_id=p_user_id AND request_key=p_request_key) INTO replay;
 PERFORM 1 FROM public.kq_equipment_wallets WHERE user_id=p_user_id FOR UPDATE;
 SELECT * INTO b FROM public.kq_living_beds WHERE user_id=p_user_id AND zone_id=zone FOR UPDATE;
 action_at:=clock_timestamp();
 result:=public.kq_medium_before_mg_residues(p_user_id,p_request_key,p_command);
 IF replay THEN RETURN result; END IF;
 IF act='bed-tidy' AND b.care_due AND b.residue_pending THEN
  UPDATE public.kq_bed_magnesium_residue_receipts SET
    disposition=CASE WHEN p_command->'cover'='true' THEN 'kept' ELSE 'outside' END,
    deadline=CASE WHEN p_command->'cover'='true' THEN public.kq_game_elapsed_deadline(action_at,
      86400,public.rpc_kq_game_clock_cutover()) END
  WHERE user_id=p_user_id AND zone_id=zone AND bed_cycle=b.cycles AND disposition='awaiting';
 ELSIF act='bed-recycle' THEN
  -- The old action consumes coarse residue units, not an identified batch.
  -- Conservatively postpone all still-pending retained Mg, never accelerate
  -- or re-credit material already due. Follow the confirmed work deadline.
  SELECT feed_ready_at INTO compost_deadline FROM public.kq_living_beds
   WHERE user_id=p_user_id AND zone_id=zone AND feed_credit=1;
  IF compost_deadline IS NOT NULL THEN
   UPDATE public.kq_bed_magnesium_residue_receipts SET deadline=greatest(deadline,compost_deadline)
   WHERE user_id=p_user_id AND zone_id=zone AND disposition='kept' AND deadline>action_at;
  END IF;
 ELSIF act='bed-mulch-remove' THEN
  UPDATE public.kq_bed_magnesium_residue_receipts SET disposition='outside'
  WHERE user_id=p_user_id AND zone_id=zone AND disposition='kept' AND deadline>action_at;
 END IF;
 RETURN result;
END $$;

REVOKE ALL ON FUNCTION public.kq_capture_bed_magnesium_residue(uuid,uuid,text,jsonb),
 public.kq_release_due_bed_magnesium_residues(uuid,text,timestamptz),
 public.kq_medium_before_mg_residues(uuid,uuid,jsonb),public.rpc_kq_medium(uuid,uuid,jsonb)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) TO service_role;
COMMIT;
