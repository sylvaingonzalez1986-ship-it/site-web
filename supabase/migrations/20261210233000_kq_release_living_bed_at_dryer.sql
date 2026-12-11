BEGIN;
SET LOCAL lock_timeout='5s';

-- The active run remains the authority for the frozen dryer lot. Its zone
-- ID stays immutable for provenance; physical occupancy ends separately.
CREATE FUNCTION public.kq_bed_released_for_drying(p_state jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT p_state->'bedReleasedForDrying' IS NOT DISTINCT FROM 'true'::jsonb;
$$;

CREATE FUNCTION public.kq_release_living_bed_at_dryer() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 -- Never accept a release flag from the incoming state or a forged insert.
 NEW.state:=NEW.state-'bedReleasedForDrying';
 IF TG_OP='INSERT' THEN RETURN NEW; END IF;
 IF public.kq_bed_released_for_drying(OLD.state) THEN
  NEW.state:=NEW.state||'{"bedReleasedForDrying":true}'::jsonb;
  RETURN NEW;
 END IF;
 IF OLD.status<>'active' OR NEW.status<>'active' OR NEW.campaign_id IS NOT NULL OR NEW.warehouse_zone_id IS NULL
  OR OLD.state->>'stageIndex' IS DISTINCT FROM '4' OR OLD.state->>'phase' IS DISTINCT FROM 'resolved'
  OR NEW.state->>'stageIndex' IS DISTINCT FROM '5' OR NEW.state->>'phase' IS DISTINCT FROM 'prepare'
  OR OLD.state->'cultureDead'='true'::jsonb
  OR OLD.state#>'{cultureCycle,dryingMethod}' IS NOT NULL
  OR NEW.state#>'{cultureCycle,dryingMethod,version}' IS DISTINCT FROM '1'::jsonb
  OR NEW.state#>>'{cultureCycle,dryingMethod,code}' IS NULL
  OR NEW.state#>>'{cultureCycle,dryingMethod,code}' NOT IN ('net-dry-trim','rack-wet-trim')
  OR NEW.state#>>'{cultureCycle,dryingReadyAt}' IS NULL
  OR coalesce((NEW.state#>>'{cultureCycle,dryingMethod,reservedGrams}')::int,0)<=0
 THEN RETURN NEW; END IF;
 -- The dryer trigger (kq_zz_freeze_drying_method) already confirmed capacity.
 -- Failure before or after this point rolls back the release and the receipt.
 UPDATE public.kq_living_beds SET active_run=NULL,care_due=true,residue_pending=true,
  reserve=greatest(0,reserve-1),cycles=cycles+1,revision=revision+1
 WHERE user_id=OLD.user_id AND zone_id=OLD.warehouse_zone_id AND active_run=OLD.id;
 IF FOUND THEN NEW.state:=NEW.state||'{"bedReleasedForDrying":true}'::jsonb; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER zzz_kq_release_living_bed_at_dryer BEFORE INSERT OR UPDATE OF state ON public.kq_runs
 FOR EACH ROW EXECUTE FUNCTION public.kq_release_living_bed_at_dryer();

DROP INDEX public.uq_kq_active_zone_run;
CREATE UNIQUE INDEX uq_kq_active_zone_run ON public.kq_runs(user_id,warehouse_zone_id)
 WHERE status='active' AND warehouse_zone_id IS NOT NULL
 AND state->'bedReleasedForDrying' IS DISTINCT FROM 'true'::jsonb;

DO $apply$
DECLARE entry record; body text;
BEGIN
 FOR entry IN SELECT * FROM (VALUES
 ('public.kq_zone_run_identity()'::regprocedure,
  $a$status='active' AND warehouse_zone_id=code$a$,
  $b$status='active' AND warehouse_zone_id=code AND NOT public.kq_bed_released_for_drying(state)$b$,1),
 ('public.kq_warehouse_validate_busy_zones(uuid,jsonb,jsonb)'::regprocedure,
  $a$FROM public.kq_runs WHERE user_id=p_user AND status='active' LOOP$a$,
  $b$FROM public.kq_runs WHERE user_id=p_user AND status='active' AND NOT public.kq_bed_released_for_drying(state) LOOP$b$,1),
 ('public.kq_medium_zones(uuid)'::regprocedure,
  $a$r.user_id=p_user AND r.status='active'$a$,
  $b$r.user_id=p_user AND r.status='active' AND NOT public.kq_bed_released_for_drying(r.state)$b$,1),
 ('public.kq_warehouse_snapshot_before_storage_climate(uuid)'::regprocedure,
  $a$'phase',r.state->'phase','startedAt',r.started_at) ORDER BY r.started_at$a$,
  $b$'phase',r.state->'phase','startedAt',r.started_at,'bedReleasedForDrying',public.kq_bed_released_for_drying(r.state)) ORDER BY r.started_at$b$,1),
 ('public.kq_supply_runs(uuid)'::regprocedure,
  $a$r.status='active' AND l.status='active'$a$,
  $b$r.status='active' AND l.status='active' AND NOT public.kq_bed_released_for_drying(r.state)$b$,1),
 ('public.kq_irrigation_snapshot(uuid,jsonb,timestamptz)'::regprocedure,
  $a$r.warehouse_zone_id=l.id AND r.status='active'$a$,
  $b$r.warehouse_zone_id=l.id AND r.status='active' AND NOT public.kq_bed_released_for_drying(r.state)$b$,2)
 ) changes(target,old_value,new_value,occurrences) LOOP
  body:=pg_get_functiondef(entry.target);
  IF length(body)-length(replace(body,entry.old_value,''))<>entry.occurrences*length(entry.old_value)
   THEN RAISE EXCEPTION 'kq_bed_dryer_release_drift: %',entry.target; END IF;
  EXECUTE replace(body,entry.old_value,entry.new_value);
 END LOOP;
END $apply$;

REVOKE ALL ON FUNCTION public.kq_bed_released_for_drying(jsonb),public.kq_release_living_bed_at_dryer()
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
