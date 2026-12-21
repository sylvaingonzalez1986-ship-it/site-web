-- Private PostgreSQL test harness. NOT a Supabase migration or a gameplay RPC.
-- The supplied partition belongs to the synthetic tissue witness, not a crop
-- coefficient. Stock uses integer in-game points, never an agronomic dosage.
CREATE SCHEMA mg_trial;
REVOKE ALL ON SCHEMA mg_trial FROM PUBLIC, anon, authenticated, service_role;
CREATE TABLE mg_trial.beds (
 id text PRIMARY KEY,
 active_run uuid UNIQUE,
 opening integer NOT NULL CHECK(opening>=0),
 available integer NOT NULL CHECK(available>=0),
 slow integer NOT NULL CHECK(slow>=0),
 crop integer NOT NULL CHECK(crop>=0),
 waiting integer NOT NULL DEFAULT 0 CHECK(waiting>=0),
 exported integer NOT NULL CHECK(exported>=0),
 companions integer NOT NULL CHECK(companions>=0),
 last_at timestamptz NOT NULL,
 CHECK(opening::bigint=available::bigint+slow+crop+waiting+exported+companions)
);
CREATE TABLE mg_trial.receipts (
 run_id uuid PRIMARY KEY,
 bed_id text NOT NULL REFERENCES mg_trial.beds,
 kept integer NOT NULL CHECK(kept>=0),
 exported_at_harvest integer NOT NULL CHECK(exported_at_harvest>=0),
 harvest_at timestamptz NOT NULL,
 ready_at timestamptz NOT NULL CHECK(ready_at>harvest_at),
 settled_at timestamptz,
 destination text CHECK(destination IN ('soil','export')),
 CHECK((settled_at IS NULL)=(destination IS NULL))
);

CREATE FUNCTION mg_trial.harvest(p_bed text,p_run uuid,p_kept integer,p_at timestamptz,p_due timestamptz)
RETURNS mg_trial.receipts LANGUAGE plpgsql SET search_path='' AS $$
DECLARE b mg_trial.beds; r mg_trial.receipts;
BEGIN
 SELECT * INTO STRICT b FROM mg_trial.beds WHERE id=p_bed FOR UPDATE;
 SELECT * INTO r FROM mg_trial.receipts WHERE run_id=p_run;
 IF FOUND THEN
  IF (r.bed_id,r.kept,r.harvest_at,r.ready_at) IS DISTINCT FROM (p_bed,p_kept,p_at,p_due)
   THEN RAISE EXCEPTION 'mg_trial_receipt_mismatch'; END IF;
  RETURN r;
 END IF;
 IF b.active_run IS DISTINCT FROM p_run OR p_run IS NULL
  OR p_kept IS NULL OR p_kept<0 OR p_kept>b.crop
  OR p_at IS NULL OR NOT isfinite(p_at) OR p_at<b.last_at
  OR p_due IS NULL OR NOT isfinite(p_due) OR p_due<=p_at
  THEN RAISE EXCEPTION 'mg_trial_invalid_harvest'; END IF;
 INSERT INTO mg_trial.receipts(run_id,bed_id,kept,exported_at_harvest,harvest_at,ready_at,settled_at,destination)
 VALUES(p_run,p_bed,p_kept,b.crop-p_kept,p_at,p_due,
   CASE WHEN p_kept=0 THEN p_at END,CASE WHEN p_kept=0 THEN 'export' END)
 RETURNING * INTO r;
 UPDATE mg_trial.beds SET active_run=NULL,crop=0,waiting=waiting+p_kept,
  exported=exported+r.exported_at_harvest,last_at=p_at WHERE id=p_bed;
 RETURN r;
END $$;

CREATE FUNCTION mg_trial.project(p_bed text,p_at timestamptz)
RETURNS mg_trial.beds LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE b mg_trial.beds; ready integer;
BEGIN
 SELECT * INTO STRICT b FROM mg_trial.beds WHERE id=p_bed;
 IF p_at IS NULL OR NOT isfinite(p_at) OR p_at<b.last_at THEN RAISE EXCEPTION 'mg_trial_clock'; END IF;
 SELECT coalesce(sum(kept),0)::integer INTO ready FROM mg_trial.receipts
 WHERE bed_id=p_bed AND settled_at IS NULL AND ready_at<=p_at;
 b.available:=b.available+ready; b.waiting:=b.waiting-ready;
 RETURN b;
END $$;

CREATE FUNCTION mg_trial.settle(p_bed text,p_at timestamptz)
RETURNS mg_trial.beds LANGUAGE plpgsql SET search_path='' AS $$
DECLARE b mg_trial.beds; ready integer;
BEGIN
 SELECT * INTO STRICT b FROM mg_trial.beds WHERE id=p_bed FOR UPDATE;
 IF p_at IS NULL OR NOT isfinite(p_at) OR p_at<b.last_at THEN RAISE EXCEPTION 'mg_trial_clock'; END IF;
 WITH settled AS (UPDATE mg_trial.receipts SET settled_at=ready_at,destination='soil'
 WHERE bed_id=p_bed AND settled_at IS NULL AND ready_at<=p_at RETURNING kept)
 SELECT coalesce(sum(kept),0)::integer INTO ready FROM settled;
 UPDATE mg_trial.beds SET available=available+ready,waiting=waiting-ready,last_at=p_at
 WHERE id=p_bed RETURNING * INTO b;
 RETURN b;
END $$;

CREATE FUNCTION mg_trial.remove(p_bed text,p_run uuid,p_at timestamptz)
RETURNS mg_trial.receipts LANGUAGE plpgsql SET search_path='' AS $$
DECLARE b mg_trial.beds; r mg_trial.receipts;
BEGIN
 SELECT * INTO STRICT b FROM mg_trial.beds WHERE id=p_bed FOR UPDATE;
 SELECT * INTO STRICT r FROM mg_trial.receipts WHERE run_id=p_run AND bed_id=p_bed FOR UPDATE;
 IF r.destination='export' AND r.settled_at=p_at THEN RETURN r; END IF;
 IF r.settled_at IS NOT NULL OR p_at IS NULL OR NOT isfinite(p_at)
  OR p_at<b.last_at OR p_at>=r.ready_at THEN RAISE EXCEPTION 'mg_trial_removal_not_pending'; END IF;
 UPDATE mg_trial.receipts SET settled_at=p_at,destination='export'
 WHERE run_id=p_run RETURNING * INTO r;
 UPDATE mg_trial.beds SET waiting=waiting-r.kept,exported=exported+r.kept,last_at=p_at WHERE id=p_bed;
 RETURN r;
END $$;

REVOKE ALL ON ALL TABLES IN SCHEMA mg_trial FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA mg_trial FROM PUBLIC, anon, authenticated, service_role;
