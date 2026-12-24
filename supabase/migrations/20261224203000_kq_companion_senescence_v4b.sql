BEGIN;
SET LOCAL lock_timeout='5s';

-- Fictional matter-provenance pilot, separate from the observational V4
-- trail. Nothing is enabled by installing this migration. No old plant is
-- assigned contents and no new mineral-credit path is introduced.
CREATE TABLE public.kq_companion_senescence_v4b_policy (
 user_id uuid NOT NULL, zone_id text NOT NULL,
 starts_at timestamptz NOT NULL CHECK(isfinite(starts_at)),
 PRIMARY KEY(user_id,zone_id),
 FOREIGN KEY(user_id,zone_id) REFERENCES public.kq_living_beds(user_id,zone_id) ON DELETE CASCADE
);
ALTER TABLE public.kq_companion_senescence_v4b_policy ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_companion_senescence_v4b_policy FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.kq_companion_senescence_v4b_enroll(p_user uuid,p_zone text) RETURNS boolean
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE b public.kq_living_beds; t timestamptz:=statement_timestamp();
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user::text,0));
 SELECT * INTO b FROM public.kq_living_beds WHERE user_id=p_user AND zone_id=p_zone AND active_run IS NULL
  AND NOT care_due AND companion_mineral_at IS NOT NULL AND companion_state IS NOT NULL FOR UPDATE;
 IF NOT FOUND OR (b.companion_state->>'at')::timestamptz IS DISTINCT FROM b.companion_mineral_at
  OR b.companion_mineral_at>t THEN RETURN false; END IF;
 INSERT INTO public.kq_companion_senescence_v4b_policy VALUES(p_user,p_zone,t) ON CONFLICT DO NOTHING;
 RETURN true;
END $$;

-- Existing V3 account moves only the documented N in funded tissue. A
-- physical loss due to stress is not a deposit. The projector passes the
-- exact quantity it actually added to fresh litter, not a stage label.
-- Move the lost share out of the existing live subaccount before calling
-- V3, then attach only the proven deposit after V3's earlier-litter step.
-- Thus new matter cannot be processed at a tick before it exists.
CREATE FUNCTION public.kq_companion_organic_loss_v4b(
 book jsonb,plants jsonb,actual_litter jsonb,litter int,processed bigint,interval_paid jsonb)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE p jsonb; prev jsonb; ident text; mass int; old_mass int; n bigint;
 clipped bigint; deposited bigint; natural_amount int; to_litter bigint:=0; lost bigint:=0;
BEGIN
 FOR p IN SELECT value FROM jsonb_array_elements(plants) WHERE value->>'container'='bed' LOOP
  ident:=p->>'id'; mass:=(p->>'biomass')::int;
  prev:=book#>ARRAY['live',ident];
  IF prev IS NULL THEN CONTINUE; END IF;
  old_mass:=(prev->>'mass')::int; n:=(prev->>'n')::bigint;
  IF mass>=old_mass OR old_mass<=0 THEN CONTINUE; END IF;
  IF n<0 OR mass<0 THEN RAISE EXCEPTION 'kq_companion_senescence_v4b_invalid'; END IF;
  natural_amount:=least(old_mass-mass,greatest(0,coalesce((actual_litter->>ident)::int,0)));
  clipped:=n*(old_mass-mass)/old_mass;
  deposited:=n*natural_amount/old_mass;
  lost:=lost+clipped-deposited; to_litter:=to_litter+deposited;
  book:=jsonb_set(book,ARRAY['live',ident],prev||jsonb_build_object('mass',mass,'n',n-clipped));
 END LOOP;
 -- V3 processes the previous litter first. Its own funded growth logic and
 -- historical N cap remain unchanged.
 book:=public.kq_companion_organic_v2(book,plants,litter,processed,interval_paid,false);
 IF to_litter>0 THEN
  IF litter<=0 THEN RAISE EXCEPTION 'kq_companion_senescence_v4b_missing_deposit'; END IF;
  book:=jsonb_set(book,'{litterN}',to_jsonb(coalesce((book->>'litterN')::bigint,0)+to_litter));
 END IF;
 RETURN jsonb_build_object('book',book,'lostN',lost,'depositedN',to_litter);
END $$;

-- Only the projector knows precisely whether this loss made litter. Record
-- its actual positive deposit in a local per-step witness. Replay of a saved
-- physical state carries the loss cursor; it does not reapply the transfer.
DO $$ DECLARE fn regprocedure:='public.kq_bed_companion_project_from_v1(jsonb,timestamptz,public.kq_living_beds,public.kq_bed_habitat_history)'::regprocedure;
 body text:=pg_get_functiondef(fn); n text; r text;
BEGIN
 FOR n,r IN SELECT * FROM (VALUES
 ('organic jsonb:=state->''organicV2''; billable boolean;',
  'organic jsonb:=state->''organicV2''; billable boolean; v4b_from timestamptz; v4b_litter jsonb; v4b_result jsonb; v4b_lost bigint:=coalesce((state->>''organicStressLossNV4b'')::bigint,0); v4b_seen boolean:=false;'),
 (' IF mineral_trace IS NOT NULL THEN
  projected_stock:=b.resource_ledger->''available'';',
  ' SELECT starts_at INTO v4b_from FROM public.kq_companion_senescence_v4b_policy WHERE user_id=b.user_id AND zone_id=b.zone_id;
 IF mineral_trace IS NOT NULL THEN
  projected_stock:=b.resource_ledger->''available'';'),
 ('sample_at:=public.kq_game_elapsed_deadline(anchor_at,i*14400::numeric,cut);',
  'sample_at:=public.kq_game_elapsed_deadline(anchor_at,i*14400::numeric,cut);
  v4b_litter:=''{}'';'),
 ($a$lit:=least(mass,4); mass:=mass-lit; IF a->>'container'='bed' THEN fresh:=fresh+lit; END IF; stage:='senescent';$a$,
  $b$lit:=least(mass,4); mass:=mass-lit; IF a->>'container'='bed' THEN
     fresh:=fresh+lit;
     IF v4b_from IS NOT NULL AND sample_at>=v4b_from AND lit>0 THEN
      v4b_litter:=jsonb_set(v4b_litter,ARRAY[a->>'id'],to_jsonb(lit));
     END IF;
    END IF; stage:='senescent';$b$),
 ($a$organic:=public.kq_companion_organic_v2(organic,out_plants,fresh+fragments,processed,plan->'interval',false);$a$,
  $b$IF v4b_from IS NOT NULL AND sample_at>=v4b_from THEN
    v4b_result:=public.kq_companion_organic_loss_v4b(organic,out_plants,v4b_litter,fresh+fragments,processed,plan->'interval');
    organic:=v4b_result->'book'; v4b_lost:=v4b_lost+(v4b_result->>'lostN')::bigint; v4b_seen:=true;
   ELSE
    organic:=public.kq_companion_organic_v2(organic,out_plants,fresh+fragments,processed,plan->'interval',false);
   END IF;$b$),
 ($a$state||jsonb_build_object('mineralIntervals',mineral_trace,'organicV2',organic)$a$,
  $b$state||jsonb_build_object('mineralIntervals',mineral_trace,'organicV2',organic)||CASE WHEN v4b_seen THEN jsonb_build_object('organicStressLossNV4b',v4b_lost) ELSE '{}'::jsonb END$b$)
 ) changes(n,r) LOOP
  IF length(body)-length(replace(body,n,''))<>length(n) THEN
   RAISE EXCEPTION 'kq_companion_senescence_v4b_drift: %',n; END IF;
  body:=replace(body,n,r);
 END LOOP;
 EXECUTE body;
END $$;
REVOKE ALL ON FUNCTION public.kq_companion_senescence_v4b_enroll(uuid,text),
 public.kq_companion_organic_loss_v4b(jsonb,jsonb,jsonb,int,bigint,jsonb)
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
