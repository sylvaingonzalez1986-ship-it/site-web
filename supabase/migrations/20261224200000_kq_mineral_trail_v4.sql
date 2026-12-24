BEGIN;
SET LOCAL lock_timeout='5s';

-- V4 fictional game-point evidence trail. Default off. This migration
-- records already posted accounting movements; it never creates points,
-- attributes historical biomass, alters stock, or changes the simulator.
CREATE FUNCTION public.kq_trail_v4_book(j jsonb) RETURNS jsonb
LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 SELECT jsonb_build_object('opening',j->'opening','inputs',j->'inputs',
  'available',j->'available','slow',j->'slow','plant',j->'plant','exports',j->'exports',
  'companionUptake',coalesce(j->'companionUptake',public.kq_resource_step(0)),
  'locked',jsonb_build_object('n',(j->>'savedN')::bigint,'p',0,'k',0,'mg',0))
$$;

CREATE FUNCTION public.kq_trail_v4_difference(before_book jsonb,after_book jsonb) RETURNS jsonb
LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 SELECT jsonb_object_agg(i,public.kq_resource_add(after_book->i,before_book->i,-1))
 FROM unnest(ARRAY['opening','inputs','available','slow','plant','exports','companionUptake','locked']) i
$$;
CREATE FUNCTION public.kq_trail_v4_residual(j jsonb) RETURNS jsonb
LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 SELECT public.kq_resource_add(public.kq_resource_add(j->'opening',j->'inputs'),
  public.kq_resource_add(public.kq_resource_add(j->'available',j->'slow'),
   public.kq_resource_add(public.kq_resource_add(j->'plant',j->'exports'),
    public.kq_resource_add(j->'companionUptake',j->'locked'))),-1)
$$;

CREATE TABLE public.kq_mineral_trail_v4_beds (
 user_id uuid NOT NULL, zone_id text NOT NULL,
 starts_at timestamptz NOT NULL CHECK(isfinite(starts_at)),
 baseline jsonb NOT NULL,
 current_book jsonb NOT NULL,
 event_no bigint NOT NULL DEFAULT 0 CHECK(event_no>=0),
 PRIMARY KEY(user_id,zone_id),
 FOREIGN KEY(user_id,zone_id) REFERENCES public.kq_living_beds(user_id,zone_id) ON DELETE CASCADE,
 CHECK(public.kq_trail_v4_residual(baseline)=public.kq_resource_step(0)),
 CHECK(public.kq_trail_v4_residual(current_book)=public.kq_resource_step(0))
);
CREATE TABLE public.kq_mineral_trail_v4_events (
 user_id uuid NOT NULL, zone_id text NOT NULL,
 event_no bigint NOT NULL CHECK(event_no>0),
 posted_at timestamptz NOT NULL CHECK(isfinite(posted_at)),
 before_book jsonb NOT NULL, after_book jsonb NOT NULL, delta jsonb NOT NULL,
 active_run_before uuid, active_run_after uuid, bed_cycle_before int NOT NULL, bed_cycle_after int NOT NULL,
 CHECK(public.kq_trail_v4_residual(delta)=public.kq_resource_step(0)),
 CHECK(delta=public.kq_trail_v4_difference(before_book,after_book)),
 PRIMARY KEY(user_id,zone_id,event_no),
 FOREIGN KEY(user_id,zone_id) REFERENCES public.kq_mineral_trail_v4_beds(user_id,zone_id) ON DELETE CASCADE
);
ALTER TABLE public.kq_mineral_trail_v4_beds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kq_mineral_trail_v4_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_mineral_trail_v4_beds,public.kq_mineral_trail_v4_events FROM PUBLIC,anon,authenticated,service_role;

-- Enrollment is explicitly internal and only at rest. The entire old ledger
-- becomes an unallocated baseline, not a fictional attribution to plants.
CREATE FUNCTION public.kq_trail_v4_enroll(p_user uuid,p_zone text) RETURNS boolean
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE b public.kq_living_beds; j jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user::text,0));
 SELECT * INTO b FROM public.kq_living_beds WHERE user_id=p_user AND zone_id=p_zone AND active_run IS NULL AND NOT care_due FOR UPDATE;
 IF NOT FOUND OR NOT public.kq_resource_valid(b.resource_ledger) THEN RETURN false; END IF;
 j:=public.kq_trail_v4_book(b.resource_ledger);
 INSERT INTO public.kq_mineral_trail_v4_beds(user_id,zone_id,starts_at,baseline,current_book)
  VALUES(p_user,p_zone,statement_timestamp(),j,j) ON CONFLICT DO NOTHING;
 RETURN true;
END $$;

-- Existing authorized game writes own the bed lock. Append the bookkeeping
-- observation in their transaction. A rollback therefore loses the record
-- along with its write; a replay with no movement cannot append a duplicate.
CREATE FUNCTION public.kq_trail_v4_checkpoint() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE e public.kq_mineral_trail_v4_beds; j0 jsonb; j1 jsonb; d jsonb;
BEGIN
 IF NEW.resource_ledger IS NOT DISTINCT FROM OLD.resource_ledger THEN RETURN NEW; END IF;
 SELECT * INTO e FROM public.kq_mineral_trail_v4_beds
 WHERE user_id=NEW.user_id AND zone_id=NEW.zone_id FOR UPDATE;
 IF NOT FOUND THEN RETURN NEW; END IF;
 j0:=public.kq_trail_v4_book(OLD.resource_ledger);
 j1:=public.kq_trail_v4_book(NEW.resource_ledger);
 IF j1 IS NOT DISTINCT FROM j0 THEN RETURN NEW; END IF;
 IF e.current_book IS DISTINCT FROM j0 OR NOT public.kq_resource_valid(NEW.resource_ledger) THEN
  RAISE EXCEPTION 'kq_mineral_trail_v4_chain'; END IF;
 d:=public.kq_trail_v4_difference(j0,j1);
 IF public.kq_trail_v4_residual(d)<>public.kq_resource_step(0) THEN
  RAISE EXCEPTION 'kq_mineral_trail_v4_balance'; END IF;
 INSERT INTO public.kq_mineral_trail_v4_events(user_id,zone_id,event_no,posted_at,before_book,after_book,delta,active_run_before,active_run_after,bed_cycle_before,bed_cycle_after)
  VALUES(NEW.user_id,NEW.zone_id,e.event_no+1,clock_timestamp(),j0,j1,d,OLD.active_run,NEW.active_run,OLD.cycles,NEW.cycles);
 UPDATE public.kq_mineral_trail_v4_beds SET current_book=j1,event_no=e.event_no+1
 WHERE user_id=NEW.user_id AND zone_id=NEW.zone_id;
 RETURN NEW;
END $$;
CREATE TRIGGER kq_zzzzzzzz_mineral_trail_v4 AFTER UPDATE ON public.kq_living_beds
 FOR EACH ROW WHEN(OLD.resource_ledger IS DISTINCT FROM NEW.resource_ledger)
 EXECUTE FUNCTION public.kq_trail_v4_checkpoint();

-- Read-only evidence. The ledger records posted changes (not effective day).
-- Root and companion witnesses use the engine's actual effective date.
-- Never attach old crop receipts to a V4 bed just because a receipt is posted
-- later. Recent lists are capped, with totals/counts covering the full period.
CREATE FUNCTION public.kq_trail_v4_snapshot(p_user uuid,p_zone text) RETURNS jsonb
LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE e public.kq_mineral_trail_v4_beds; live jsonb; trace_ok boolean; all_count bigint;
 recent_events jsonb; root_rows jsonb; companion_rows jsonb; residue_rows jsonb;
 roots_count bigint; companions_count bigint; residues_count bigint;
 root_total jsonb; root_coverage jsonb; companion_total jsonb; residue_points jsonb; residue_released jsonb;
BEGIN
 SELECT * INTO e FROM public.kq_mineral_trail_v4_beds WHERE user_id=p_user AND zone_id=p_zone;
 IF NOT FOUND THEN RETURN jsonb_build_object('version',4,'status','disabled'); END IF;
 SELECT public.kq_trail_v4_book(resource_ledger) INTO live FROM public.kq_living_beds
 WHERE user_id=p_user AND zone_id=p_zone;
 SELECT count(*),coalesce(bool_and(event_no=expected_no AND before_book=previous_book
   AND public.kq_trail_v4_residual(delta)=public.kq_resource_step(0)), true)
 INTO all_count,trace_ok FROM (
  SELECT x.*,row_number() OVER (ORDER BY event_no) expected_no,
   lag(after_book,1,e.baseline) OVER (ORDER BY event_no) previous_book
  FROM public.kq_mineral_trail_v4_events x WHERE user_id=p_user AND zone_id=p_zone) h;
 trace_ok:=trace_ok AND all_count=e.event_no AND e.current_book=live
  AND e.current_book=coalesce((SELECT after_book FROM public.kq_mineral_trail_v4_events
    WHERE user_id=p_user AND zone_id=p_zone ORDER BY event_no DESC LIMIT 1),e.baseline);
 SELECT coalesce(jsonb_agg(to_jsonb(evt) ORDER BY event_no DESC),'[]') INTO recent_events FROM (
  SELECT event_no,posted_at,delta,active_run_before,active_run_after,bed_cycle_before,bed_cycle_after
  FROM public.kq_mineral_trail_v4_events WHERE user_id=p_user AND zone_id=p_zone ORDER BY event_no DESC LIMIT 25) evt;

 WITH witness AS (
  SELECT r.id AS run_id,a.ord AS event_no,
   jsonb_build_object('n',(a.v#>>'{rootNitrogen,taken}')::bigint,
    'p',(a.v#>>'{rootPK,p,taken}')::bigint,
    'k',(a.v#>>'{rootPK,k,taken}')::bigint,
    'mg',(a.v#>>'{rootMg,taken}')::bigint) AS taken,
   a.v#>>'{rootNitrogen,taken}' IS NOT NULL AS has_n,
   a.v#>>'{rootPK,p,taken}' IS NOT NULL AS has_p,a.v#>>'{rootPK,k,taken}' IS NOT NULL AS has_k,
   a.v#>>'{rootMg,taken}' IS NOT NULL AS has_mg,r.started_at
  FROM public.kq_runs r CROSS JOIN LATERAL
   jsonb_array_elements(CASE WHEN jsonb_typeof(r.state#>'{cultureCycle,events}')='array'
    THEN r.state#>'{cultureCycle,events}' ELSE '[]' END) WITH ORDINALITY a(v,ord)
  WHERE r.user_id=p_user AND r.warehouse_zone_id=p_zone AND r.campaign_id IS NULL
   AND r.started_at>=e.starts_at AND a.ord<=4
   AND (a.v#>>'{rootNitrogen,taken}' IS NOT NULL OR a.v#>>'{rootPK,p,taken}' IS NOT NULL
    OR a.v#>>'{rootPK,k,taken}' IS NOT NULL OR a.v#>>'{rootMg,taken}' IS NOT NULL)
 ), tally AS (
  SELECT count(*) n,jsonb_build_object('n',sum((taken->>'n')::bigint),
   'p',sum((taken->>'p')::bigint),'k',sum((taken->>'k')::bigint),
   'mg',sum((taken->>'mg')::bigint)) total,
   jsonb_build_object(
    'n',jsonb_build_object('present',count(*) FILTER(WHERE has_n),'missing',count(*) FILTER(WHERE NOT has_n)),
    'p',jsonb_build_object('present',count(*) FILTER(WHERE has_p),'missing',count(*) FILTER(WHERE NOT has_p)),
    'k',jsonb_build_object('present',count(*) FILTER(WHERE has_k),'missing',count(*) FILTER(WHERE NOT has_k)),
    'mg',jsonb_build_object('present',count(*) FILTER(WHERE has_mg),'missing',count(*) FILTER(WHERE NOT has_mg))) coverage FROM witness
 )
 SELECT n,total,coverage,(SELECT coalesce(jsonb_agg(to_jsonb(w) ORDER BY started_at DESC,event_no DESC),'[]')
  FROM (SELECT * FROM witness ORDER BY started_at DESC,event_no DESC LIMIT 25) w)
 INTO roots_count,root_total,root_coverage,root_rows FROM tally;

 WITH witness AS (
   SELECT a.at_time,part.v->>'id' AS companion_id,part.v->>'species' AS species,
    part.v->'taken' AS taken,part.v->'demand' AS demand
   FROM public.kq_bed_companion_mineral_receipts a CROSS JOIN LATERAL jsonb_array_elements(a.receipt->'plants') part(v)
   WHERE a.user_id=p_user AND a.zone_id=p_zone AND a.at_time>=e.starts_at
 ), tally AS (
  SELECT count(*) n,jsonb_build_object('n',coalesce(sum((taken->>'n')::bigint),0),
   'p',coalesce(sum((taken->>'p')::bigint),0),'k',coalesce(sum((taken->>'k')::bigint),0),
   'mg',coalesce(sum((taken->>'mg')::bigint),0)) total FROM witness
 )
 SELECT n,total,(SELECT coalesce(jsonb_agg(to_jsonb(w) ORDER BY at_time DESC,companion_id),'[]')
  FROM (SELECT * FROM witness ORDER BY at_time DESC,companion_id LIMIT 25) w)
 INTO companions_count,companion_total,companion_rows FROM tally;

 WITH witness AS (
  SELECT r.run_id,r.bed_cycle,r.points,r.released,r.disposition,r.at_time,r.next_at,r.work
  FROM public.kq_bed_recycling_v3_receipts r JOIN public.kq_runs crop ON crop.id=r.run_id
  AND crop.user_id=r.user_id AND crop.warehouse_zone_id=r.zone_id
  WHERE r.user_id=p_user AND r.zone_id=p_zone AND crop.started_at>=e.starts_at
 ), tally AS (
  SELECT count(*) n,
   jsonb_build_object('n',coalesce(sum((points->>'n')::bigint),0),'p',coalesce(sum((points->>'p')::bigint),0),
    'k',coalesce(sum((points->>'k')::bigint),0),'mg',coalesce(sum((points->>'mg')::bigint),0)) pts,
   jsonb_build_object('n',coalesce(sum((released->>'n')::bigint),0),'p',coalesce(sum((released->>'p')::bigint),0),
    'k',coalesce(sum((released->>'k')::bigint),0),'mg',coalesce(sum((released->>'mg')::bigint),0)) rel
  FROM witness
 )
 SELECT n,pts,rel,(SELECT coalesce(jsonb_agg(to_jsonb(w) ORDER BY bed_cycle DESC),'[]')
  FROM (SELECT * FROM witness ORDER BY bed_cycle DESC LIMIT 25) w)
 INTO residues_count,residue_points,residue_released,residue_rows FROM tally;

 RETURN jsonb_build_object('version',4,'status','enrolled','startsAt',e.starts_at,'baselineAttribution','unassigned',
  'baseline',e.baseline,'current',e.current_book,'delta',public.kq_trail_v4_difference(e.baseline,e.current_book),
  'balance',public.kq_trail_v4_residual(e.current_book),'chainValid',trace_ok,'events',e.event_no,'recentEvents',recent_events,
  'inputsProvenance','mixed-accounting-not-all-external',
  'roots',jsonb_build_object('count',roots_count,'taken',root_total,'coverage',root_coverage,'totals','observed-only-null-without-witness','recent',root_rows),
  'companions',jsonb_build_object('count',companions_count,'taken',companion_total,'recent',companion_rows,'destination','cumulative-not-live-tissue'),
  'cropResidues',jsonb_build_object('count',residues_count,'captured',residue_points,'returned',residue_released,
   'recent',residue_rows,'destination','subset-of-net-exports'),
  'legacyAttribution','not-reconstructed');
END $$;

REVOKE ALL ON FUNCTION public.kq_trail_v4_book(jsonb),public.kq_trail_v4_difference(jsonb,jsonb),
 public.kq_trail_v4_residual(jsonb),public.kq_trail_v4_enroll(uuid,text),public.kq_trail_v4_checkpoint(),
 public.kq_trail_v4_snapshot(uuid,text) FROM PUBLIC,anon,authenticated,service_role;
-- Lab read only. Access is explicitly server-side and must be owner-scoped by
-- any eventual route. No service permission to enroll, or edit the trail.
CREATE FUNCTION public.rpc_kq_trail_v4_snapshot(p_user_id uuid,p_zone_id text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT public.kq_trail_v4_snapshot(p_user_id,p_zone_id)
$$;
REVOKE ALL ON FUNCTION public.rpc_kq_trail_v4_snapshot(uuid,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_trail_v4_snapshot(uuid,text) TO service_role;
COMMIT;
