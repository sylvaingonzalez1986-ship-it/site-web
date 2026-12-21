BEGIN;
SET LOCAL lock_timeout='5s';

-- No backfill and no enrolled bed by default. Even a compromised rollout
-- configuration cannot select multiple beds.
CREATE TABLE public.kq_mg_residue_trial_bed (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 user_id uuid NOT NULL,
 zone_id text NOT NULL,
 starts_at timestamptz NOT NULL,
 expires_at timestamptz NOT NULL,
 CHECK (isfinite(starts_at) AND isfinite(expires_at)
   AND expires_at>starts_at AND expires_at<=starts_at+interval '30 days'),
 FOREIGN KEY(user_id,zone_id) REFERENCES public.kq_living_beds(user_id,zone_id) ON DELETE CASCADE
);
ALTER TABLE public.kq_mg_residue_trial_bed ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_mg_residue_trial_bed FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.rpc_kq_mg_residue_trial_cutoff(p_user_id uuid,p_zone_id text)
RETURNS timestamptz LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT t.starts_at FROM public.kq_mg_residue_trial_bed t
 JOIN public.kq_living_beds b ON b.user_id=t.user_id AND b.zone_id=t.zone_id
 WHERE t.user_id=p_user_id AND t.zone_id=p_zone_id
 AND statement_timestamp()>=t.starts_at AND statement_timestamp()<t.expires_at
 AND b.companion_mineral_at IS NOT NULL AND b.companion_state IS NOT NULL
$$;
REVOKE ALL ON FUNCTION public.rpc_kq_mg_residue_trial_cutoff(uuid,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_mg_residue_trial_cutoff(uuid,text) TO service_role;

-- The server's preliminary check is optional advice. The atomic installation
-- in the dryer transaction must independently bind the same enrolled bed and
-- a new harvest from a run actually started after enrolment.
DO $apply$
DECLARE fn regprocedure:='public.kq_capture_bed_magnesium_residue(uuid,uuid,text,jsonb)'::regprocedure;
 def text; anchor text:=$a$ leaves:=(p_tissues->>'leaves')::int; weight:=(p_tissues->>'total')::int;$a$;
BEGIN
 def:=pg_get_functiondef(fn);
 IF length(def)-length(replace(def,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION 'kq_mg_residue_trial_definition_drift'; END IF;
 EXECUTE replace(def,anchor,$b$
 IF NOT EXISTS(
  SELECT FROM public.kq_mg_residue_trial_bed t
  JOIN public.kq_runs r ON r.user_id=t.user_id AND r.warehouse_zone_id=t.zone_id
  WHERE t.user_id=p_user AND t.zone_id=p_zone AND r.id=p_run
   AND r.status='active' AND r.campaign_id IS NULL
   AND r.started_at>=t.starts_at AND r.started_at<t.expires_at
   AND statement_timestamp()>=t.starts_at AND statement_timestamp()<t.expires_at
 ) THEN RETURN; END IF;
 leaves:=(p_tissues->>'leaves')::int; weight:=(p_tissues->>'total')::int;$b$);
END $apply$;
COMMIT;
