BEGIN;
SET LOCAL lock_timeout='5s';

-- Read-only presentation. The existing permission predicate and command
-- remain authoritative; no eligibility, stock, cost or save is changed.
CREATE FUNCTION public.kq_bed_mycorrhiza_reason(b public.kq_living_beds)
RETURNS text LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE r public.kq_runs; h public.kq_bed_habitat_history;
BEGIN
 IF public.kq_bed_mycorrhiza_can_inoculate(b) THEN RETURN 'ready'; END IF;
 IF b.active_run IS NULL THEN RETURN 'no-active-run'; END IF;
 SELECT * INTO r FROM public.kq_runs
 WHERE id=b.active_run AND user_id=b.user_id AND warehouse_zone_id=b.zone_id;
 IF NOT FOUND THEN RETURN 'run-unconfirmed'; END IF;
 IF r.status IS DISTINCT FROM 'active' THEN RETURN 'inactive-run'; END IF;
 IF r.state->>'cultureDead'='true' THEN RETURN 'culture-ended'; END IF;
 IF r.campaign_id IS NOT NULL THEN RETURN 'campaign'; END IF;
 IF r.state->>'rulesVersion' IS DISTINCT FROM '3' THEN RETURN 'legacy-run'; END IF;
 SELECT * INTO h FROM public.kq_bed_habitat_history
 WHERE run_id=r.id AND user_id=b.user_id AND zone_id=b.zone_id;
 IF FOUND AND h.mycorrhiza IS NOT NULL THEN RETURN 'already-applied'; END IF;
 IF r.state->>'stageIndex' NOT IN ('1','2') THEN RETURN 'stage-unavailable'; END IF;
 IF NOT FOUND THEN RETURN 'habitat-unconfirmed'; END IF;
 IF h.closed_at IS NOT NULL THEN RETURN 'habitat-closed'; END IF;
 RETURN 'unconfirmed';
END $$;

ALTER FUNCTION public.kq_living_bed_snapshot(uuid) RENAME TO kq_living_bed_snapshot_before_mycorrhiza_reason;
CREATE FUNCTION public.kq_living_bed_snapshot(p_user uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE base jsonb:=public.kq_living_bed_snapshot_before_mycorrhiza_reason(p_user); b public.kq_living_beds;
BEGIN
 IF base->>'mycorrhizaAvailable' IS DISTINCT FROM 'true' THEN RETURN base; END IF;
 FOR b IN SELECT * FROM public.kq_living_beds WHERE user_id=p_user LOOP
  IF NOT coalesce((base->'beds') ? b.zone_id,false) THEN CONTINUE; END IF;
  base:=jsonb_set(base,ARRAY['beds',b.zone_id,'mycorrhizaReason'],to_jsonb(public.kq_bed_mycorrhiza_reason(b)));
 END LOOP;
 RETURN base;
END $$;
REVOKE ALL ON FUNCTION public.kq_bed_mycorrhiza_reason(public.kq_living_beds),
 public.kq_living_bed_snapshot_before_mycorrhiza_reason(uuid),public.kq_living_bed_snapshot(uuid)
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
