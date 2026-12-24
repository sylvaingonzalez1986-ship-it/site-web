BEGIN;
SET LOCAL lock_timeout='5s';
-- Experimental game-point accounting, opt-in and forward only. No old crop
-- is reconstructed, no production policy is populated by the migration.
CREATE TABLE public.kq_bed_recycling_v3_policy (
 user_id uuid NOT NULL, zone_id text NOT NULL, starts_at timestamptz NOT NULL CHECK(isfinite(starts_at)),
 PRIMARY KEY(user_id,zone_id), FOREIGN KEY(user_id,zone_id) REFERENCES public.kq_living_beds(user_id,zone_id) ON DELETE CASCADE
);
ALTER TABLE public.kq_bed_recycling_v3_policy ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_bed_recycling_v3_policy FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE public.kq_bed_recycling_v3_receipts (
 run_id uuid PRIMARY KEY, user_id uuid NOT NULL, zone_id text NOT NULL, bed_cycle integer NOT NULL CHECK(bed_cycle>0),
 points jsonb NOT NULL, released jsonb NOT NULL DEFAULT '{"n":0,"p":0,"k":0,"mg":0}',
 disposition text NOT NULL DEFAULT 'awaiting' CHECK(disposition IN ('awaiting','kept','outside','released')),
 at_time timestamptz, next_at timestamptz, work int NOT NULL DEFAULT 0 CHECK(work BETWEEN 0 AND 6),
 UNIQUE(user_id,zone_id,bed_cycle), FOREIGN KEY(user_id,zone_id) REFERENCES public.kq_living_beds(user_id,zone_id) ON DELETE CASCADE
);
ALTER TABLE public.kq_bed_recycling_v3_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_bed_recycling_v3_receipts FROM PUBLIC,anon,authenticated,service_role;
-- Reuse the server-only geometry witness and old pilot fallback. V3 cannot
-- share a crop with the old Mg pilot: only one receipt system may capture it.
-- Internal, deliberate one-bed enrollment at a rest boundary. Allows a
-- bare bed to receive the same dated witnesses without planting a companion.
-- Never activate or reconstruct older crops by installing the migration.
CREATE FUNCTION public.kq_bed_recycling_v3_enroll(p_user uuid,p_zone text) RETURNS boolean
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE b public.kq_living_beds; t timestamptz:=statement_timestamp(); stamped jsonb; h jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user::text,0));
 SELECT * INTO b FROM public.kq_living_beds WHERE user_id=p_user AND zone_id=p_zone AND active_run IS NULL
  AND feed_ready_at IS NULL AND NOT care_due FOR UPDATE;
 IF NOT FOUND OR EXISTS(SELECT FROM public.kq_mg_residue_trial_bed WHERE user_id=p_user AND zone_id=p_zone AND starts_at<=t AND t<expires_at) THEN RETURN false; END IF;
 IF b.companion_mineral_at IS NULL THEN
  stamped:=public.kq_bed_companion_project(b.companion_state,t,b);
  IF stamped IS NULL THEN
   h:=public.kq_bed_habitat_summary(b,t);
   stamped:=jsonb_build_object('at',t,'plants','[]'::jsonb,'fresh',0,'processed',0,
    'sharedWater',coalesce((h#>>'{pockets,water,0}')::int,(h->>'water')::int),'sharedAir',(h->>'airIndex')::int);
  END IF;
  IF jsonb_typeof(stamped->'plants') IS DISTINCT FROM 'array' OR (stamped->>'at')::timestamptz>t THEN RETURN false; END IF;
  UPDATE public.kq_living_beds SET companion_state=stamped-'mineralIntervals',
    companion_mineral_at=(stamped->>'at')::timestamptz,companion_mineral_started_at=t,
    companion_mineral_carry=NULL WHERE user_id=p_user AND zone_id=p_zone;
 END IF;
 INSERT INTO public.kq_bed_recycling_v3_policy VALUES(p_user,p_zone,t) ON CONFLICT DO NOTHING;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.kq_bed_recycling_v3_enroll(uuid,text) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.kq_bed_recycling_v3_cutoff(p_user uuid,p_zone text) RETURNS timestamptz
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT p.starts_at FROM public.kq_bed_recycling_v3_policy p JOIN public.kq_living_beds b USING(user_id,zone_id)
 WHERE p.user_id=p_user AND p.zone_id=p_zone AND p.starts_at<=statement_timestamp()
 AND b.companion_mineral_at IS NOT NULL AND b.companion_state IS NOT NULL
 AND NOT EXISTS(SELECT FROM public.kq_mg_residue_trial_bed t WHERE t.user_id=p_user AND t.zone_id=p_zone
   AND t.starts_at<=statement_timestamp() AND statement_timestamp()<t.expires_at)
$$;
CREATE FUNCTION public.rpc_kq_recycling_v3_cutoff(p_user_id uuid,p_zone_id text) RETURNS timestamptz
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT public.kq_bed_recycling_v3_cutoff(p_user_id,p_zone_id)
$$;
ALTER FUNCTION public.kq_capture_bed_magnesium_residue(uuid,uuid,text,jsonb) RENAME TO kq_capture_bed_magnesium_residue_legacy;
CREATE FUNCTION public.kq_capture_bed_magnesium_residue(p_run uuid,p_user uuid,p_zone text,p_tissues jsonb)
RETURNS void LANGUAGE plpgsql SET search_path='' AS $$
DECLARE b public.kq_living_beds; cutoff timestamptz; leaves int; total int; retained jsonb;
BEGIN
 cutoff:=public.kq_bed_recycling_v3_cutoff(p_user,p_zone);
 IF cutoff IS NULL THEN
  IF p_tissues->'version'='1'::jsonb THEN PERFORM public.kq_capture_bed_magnesium_residue_legacy(p_run,p_user,p_zone,p_tissues); END IF; RETURN; END IF;
 IF jsonb_typeof(p_tissues) IS DISTINCT FROM 'object' OR p_tissues->'version' IS DISTINCT FROM '2'
  OR coalesce(p_tissues->>'leaves','') !~ '^[0-9]{1,4}$' OR coalesce(p_tissues->>'total','') !~ '^[0-9]{1,4}$' THEN RETURN; END IF;
 leaves:=(p_tissues->>'leaves')::int; total:=(p_tissues->>'total')::int;
 IF leaves<=0 OR leaves>=total THEN RETURN; END IF;
 IF NOT EXISTS(SELECT FROM public.kq_runs r WHERE r.id=p_run AND r.user_id=p_user AND r.warehouse_zone_id=p_zone
   AND r.status='active' AND r.campaign_id IS NULL AND r.started_at>=cutoff) THEN RETURN; END IF;
 SELECT * INTO b FROM public.kq_living_beds WHERE user_id=p_user AND zone_id=p_zone AND active_run=p_run FOR UPDATE;
 IF NOT FOUND THEN RETURN; END IF;
 SELECT jsonb_object_agg(i,(b.resource_ledger#>>ARRAY['plant',i])::bigint*leaves/total) INTO retained FROM unnest(ARRAY['n','p','k','mg']) i;
 IF retained<>public.kq_resource_step(0) AND NOT EXISTS(SELECT FROM public.kq_bed_magnesium_residue_receipts WHERE run_id=p_run) THEN
  INSERT INTO public.kq_bed_recycling_v3_receipts(run_id,user_id,zone_id,bed_cycle,points)
   VALUES(p_run,p_user,p_zone,b.cycles+1,retained) ON CONFLICT(run_id) DO NOTHING;
 END IF;
END $$;
-- Deliberately separate from the existing gross harvest export account.
-- Pending material is a subaccount of exports until returned. A release
-- transfers these points back, not an external input. The six checkpoint
-- steps are a fictional pacing rule using existing habitat observations.
CREATE FUNCTION public.kq_bed_recycling_v3_plan(receipts jsonb,t timestamptz,water int,air int,cut timestamptz) RETURNS jsonb
LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE r jsonb; delta jsonb:=public.kq_resource_step(0); target jsonb; q int; updated jsonb:='[]';
BEGIN
 FOR r IN SELECT value FROM jsonb_array_elements(coalesce(receipts,'[]')) LOOP
  IF r->>'disposition'='kept' AND (r->>'next_at')::timestamptz<=t AND water IS NOT NULL AND air IS NOT NULL THEN
   q:=least(6,(r->>'work')::int+CASE WHEN water BETWEEN 42 AND 89 AND air>=30 THEN 1 ELSE 0 END);
   SELECT jsonb_object_agg(i,(r#>>ARRAY['points',i])::bigint*q/6) INTO target FROM unnest(ARRAY['n','p','k','mg']) i;
   delta:=public.kq_resource_add(delta,public.kq_resource_add(target,r->'released',-1));
   r:=r||jsonb_build_object('work',q,'released',target,
    'next_at',CASE WHEN q<6 THEN public.kq_game_elapsed_deadline(t,14400,cut) END,
    'disposition',CASE WHEN q=6 THEN 'released' ELSE 'kept' END);
  END IF;
  updated:=updated||jsonb_build_array(r);
 END LOOP;
 RETURN jsonb_build_object('receipts',updated,'delta',delta);
END $$;
CREATE FUNCTION public.kq_bed_recycling_v3_tick(b public.kq_living_beds,j jsonb,t timestamptz,water int,air int) RETURNS jsonb
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE receipts jsonb; plan jsonb; delta jsonb; r jsonb;
BEGIN
 SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.next_at,x.run_id),'[]') INTO receipts FROM
  (SELECT * FROM public.kq_bed_recycling_v3_receipts WHERE user_id=b.user_id AND zone_id=b.zone_id
   AND disposition='kept' AND next_at<=t FOR UPDATE) x;
 plan:=public.kq_bed_recycling_v3_plan(receipts,t,water,air,public.rpc_kq_game_clock_cutover());
 delta:=plan->'delta';
 IF EXISTS(SELECT FROM unnest(ARRAY['n','p','k','mg']) i WHERE (j#>>ARRAY['exports',i])::bigint<(delta->>i)::bigint)
 THEN RAISE EXCEPTION 'kq_bed_recycling_v3_conservation'; END IF;
 j:=j||jsonb_build_object('exports',public.kq_resource_add(j->'exports',delta,-1),'available',public.kq_resource_add(j->'available',delta));
 FOR r IN SELECT value FROM jsonb_array_elements(plan->'receipts') LOOP
  UPDATE public.kq_bed_recycling_v3_receipts SET work=(r->>'work')::int,released=r->'released',
   next_at=(r->>'next_at')::timestamptz,disposition=r->>'disposition' WHERE run_id=(r->>'run_id')::uuid;
 END LOOP;
 IF NOT public.kq_resource_valid(j) THEN RAISE EXCEPTION 'kq_bed_recycling_v3_conservation'; END IF;
 RETURN j;
END $$;
REVOKE ALL ON FUNCTION public.kq_bed_recycling_v3_plan(jsonb,timestamptz,int,int,timestamptz) FROM PUBLIC,anon,authenticated,service_role;
-- Record the actual shared habitat reading alongside each retained growth
-- witness. No missing or future reading is reconstructed as a favourable one.
DO $$ DECLARE fn regprocedure:='public.kq_bed_companion_project_from_v1(jsonb,timestamptz,public.kq_living_beds,public.kq_bed_habitat_history)'::regprocedure; body text; needle text; replacement text;
BEGIN
 body:=pg_get_functiondef(fn);
 FOR needle,replacement IN SELECT * FROM (VALUES
 ($a$IF b.user_id IS NOT NULL AND (fresh>0$a$,
  $b$IF b.user_id IS NOT NULL AND (EXISTS(SELECT FROM public.kq_bed_recycling_v3_receipts r WHERE r.user_id=b.user_id AND r.zone_id=b.zone_id AND r.disposition='kept') OR fresh>0$b$),
 ('organic jsonb:=state->''organicV2''; billable boolean;',
  'organic jsonb:=state->''organicV2''; billable boolean; recycling_samples jsonb:=coalesce(state->''recyclingV3Samples'',''{}''); recycling_preview jsonb; recycling_plan jsonb; sample jsonb;'),
 ($a$  projected_stock:=b.resource_ledger->'available';$a$,
  $b$  projected_stock:=b.resource_ledger->'available';
  SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.next_at,r.run_id),'[]') INTO recycling_preview
  FROM public.kq_bed_recycling_v3_receipts r WHERE r.user_id=b.user_id AND r.zone_id=b.zone_id AND r.disposition='kept';$b$),
 ($a$   projected_stock:=plan->'stock'; projected_carry:=plan->'carry'; prior_at:=boundary;$a$,
  $b$   projected_stock:=plan->'stock'; projected_carry:=plan->'carry'; prior_at:=boundary;
   sample:=recycling_samples->entry.key;
   IF recycling_preview<>'[]'::jsonb AND sample IS NOT NULL THEN
    recycling_plan:=public.kq_bed_recycling_v3_plan(recycling_preview,boundary,(sample->>'water')::int,(sample->>'air')::int,cut);
    recycling_preview:=recycling_plan->'receipts';
    projected_stock:=public.kq_resource_add(projected_stock,recycling_plan->'delta');
   END IF;$b$),
 ($a$   mineral_trace:=jsonb_set(mineral_trace,ARRAY[extract(epoch FROM sample_at)::text],plan->'interval');$a$,
  $b$   IF EXISTS(SELECT FROM jsonb_array_elements(recycling_preview) r WHERE r->>'disposition'='kept') THEN
    recycling_samples:=jsonb_set(recycling_samples,ARRAY[extract(epoch FROM sample_at)::text],jsonb_build_object('water',shared_water,'air',air));
    recycling_plan:=public.kq_bed_recycling_v3_plan(recycling_preview,sample_at,shared_water,air,cut);
    recycling_preview:=recycling_plan->'receipts';
    projected_stock:=public.kq_resource_add(projected_stock,recycling_plan->'delta');
   END IF;
   mineral_trace:=jsonb_set(mineral_trace,ARRAY[extract(epoch FROM sample_at)::text],plan->'interval');$b$),
 ($a$state||jsonb_build_object('mineralIntervals',mineral_trace,'organicV2',organic)$a$,
  $b$state||jsonb_build_object('mineralIntervals',mineral_trace,'organicV2',organic)||CASE WHEN recycling_samples<>'{}'::jsonb THEN jsonb_build_object('recyclingV3Samples',recycling_samples) ELSE '{}'::jsonb END$b$)
 ) changes(n,r) LOOP
 IF length(body)-length(replace(body,needle,''))<>length(needle) THEN RAISE EXCEPTION 'kq_bed_recycling_v3_projection_drift: %',needle; END IF;
 body:=replace(body,needle,replacement);
 END LOOP;
 EXECUTE body;
END $$;
-- Post the return at the authentic mineral checkpoint, after funding this
-- interval and before the next. It cannot be borrowed by an earlier tick.
DO $$ DECLARE fn regprocedure:='public.kq_settle_companion_minerals_v1(uuid,text,timestamptz,integer,uuid)'::regprocedure; body text; needle text:=$a$  carry:=next_carry; cursor_at:=t; b.companion_state:=state_after;$a$;
BEGIN
 body:=pg_get_functiondef(fn);
 IF length(body)-length(replace(body,needle,''))<>length(needle) THEN RAISE EXCEPTION 'kq_bed_recycling_v3_drift'; END IF;
 EXECUTE replace(body,needle,$a$  IF state_after#>ARRAY['recyclingV3Samples',trace_key] IS NOT NULL THEN
   j:=public.kq_bed_recycling_v3_tick(b,j,t,(state_after#>>ARRAY['recyclingV3Samples',trace_key,'water'])::int,(state_after#>>ARRAY['recyclingV3Samples',trace_key,'air'])::int);
   state_after:=state_after#-ARRAY['recyclingV3Samples',trace_key];
   IF state_after->'recyclingV3Samples'='{}'::jsonb THEN state_after:=state_after-'recyclingV3Samples'; END IF;
  END IF;
$a$||needle);
END $$;
-- Route the same validated tidy/remove/recycle actions through V3. Locks,
-- ownership, server prices and request-receipt semantics stay upstream.
ALTER FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) RENAME TO kq_medium_before_crop_recycling_v3;
CREATE FUNCTION public.rpc_kq_medium(p_user_id uuid,p_request_key uuid,p_command jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE b public.kq_living_beds; crop public.kq_runs; result jsonb; replay boolean; tracked boolean; settled jsonb; operation_at timestamptz; act text:=p_command->>'action'; zone text:=p_command->>'zoneId';
BEGIN
 IF act NOT IN ('bed-tidy','bed-mulch-remove','bed-recycle') OR act IS NULL THEN
  RETURN public.kq_medium_before_crop_recycling_v3(p_user_id,p_request_key,p_command);
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('kq-equipment:'||p_user_id::text,0));
 SELECT EXISTS(SELECT FROM public.kq_medium_receipts WHERE user_id=p_user_id AND request_key=p_request_key) INTO replay;
 IF replay THEN RETURN public.kq_medium_before_crop_recycling_v3(p_user_id,p_request_key,p_command); END IF;
 PERFORM 1 FROM public.kq_equipment_wallets WHERE user_id=p_user_id FOR UPDATE;
 PERFORM 1 FROM public.kq_staff_accounts WHERE user_id=p_user_id FOR UPDATE;
 SELECT rr.* INTO crop FROM public.kq_runs rr JOIN public.kq_living_beds bb ON bb.active_run=rr.id AND bb.user_id=rr.user_id AND bb.zone_id=rr.warehouse_zone_id
 WHERE bb.user_id=p_user_id AND bb.zone_id=zone FOR UPDATE OF rr;
 SELECT * INTO b FROM public.kq_living_beds WHERE user_id=p_user_id AND zone_id=zone FOR UPDATE;
 IF NOT EXISTS(SELECT FROM public.kq_bed_recycling_v3_receipts WHERE user_id=p_user_id AND zone_id=zone AND disposition IN ('awaiting','kept')) THEN
  RETURN public.kq_medium_before_crop_recycling_v3(p_user_id,p_request_key,p_command);
 END IF;
 operation_at:=statement_timestamp();
 IF NOT replay AND act='bed-mulch-remove' AND EXISTS(
 SELECT FROM public.kq_bed_recycling_v3_receipts WHERE user_id=p_user_id AND zone_id=zone AND disposition='kept') THEN
  IF b.active_run IS NOT NULL AND (crop.id IS DISTINCT FROM b.active_run OR EXISTS(
   SELECT FROM jsonb_array_elements(crop.state#>'{cultureCycle,events}') WITH ORDINALITY AS e(value,ord)
   LEFT JOIN LATERAL public.kq_culture_event_window(crop.state->'cultureCycle',(e.ord-1)::int) w ON true
   WHERE e.ord<=4 AND e.value->>'status'='upcoming' AND (w.open_at IS NULL OR w.open_at<=operation_at)
  )) THEN RAISE EXCEPTION 'kq_bed_mulch_root_pending'; END IF;
  -- Seal the elapsed prefix before removing it. Never take credit from after removal.
  FOR pass IN 1..40 LOOP
   settled:=public.kq_settle_companion_minerals_v1(p_user_id,zone,operation_at,12,b.active_run);
   IF settled->>'status'<>'ok' THEN RAISE EXCEPTION 'kq_bed_recycling_v3_unsealed'; END IF;
   EXIT WHEN (settled->>'ticks')::int<12;
   IF pass=40 THEN RAISE EXCEPTION 'kq_bed_recycling_v3_backlog'; END IF;
  END LOOP;
 END IF;
 SELECT EXISTS(SELECT FROM public.kq_bed_recycling_v3_receipts WHERE user_id=p_user_id AND zone_id=zone AND bed_cycle=b.cycles AND disposition='awaiting') INTO tracked;
 result:=public.kq_medium_before_crop_recycling_v3(p_user_id,p_request_key,p_command);
 IF replay THEN RETURN result; END IF;
 IF act='bed-tidy' AND b.care_due AND b.residue_pending AND tracked THEN
  UPDATE public.kq_bed_recycling_v3_receipts SET disposition=CASE WHEN p_command->'cover'='true' THEN 'kept' ELSE 'outside' END,
  at_time=operation_at,next_at=CASE WHEN p_command->'cover'='true' THEN public.kq_game_elapsed_deadline(operation_at,14400,public.rpc_kq_game_clock_cutover()) END
  WHERE user_id=p_user_id AND zone_id=zone AND bed_cycle=b.cycles AND disposition='awaiting';
  -- In this forward-only pilot, outside means permanent disposal, not generic
  -- stock. Do not let the generic tidy credit replay these same tissue points.
  IF p_command->'cover'='false' THEN
   UPDATE public.kq_bed_mulch_stock SET units=units-b.area WHERE user_id=p_user_id AND code='residues' AND units>=b.area;
   IF NOT FOUND THEN RAISE EXCEPTION 'kq_bed_recycling_v3_stock'; END IF;
  END IF;
 ELSIF act='bed-mulch-remove' THEN
  UPDATE public.kq_bed_recycling_v3_receipts SET disposition='outside',next_at=NULL WHERE user_id=p_user_id AND zone_id=zone AND disposition='kept';
 ELSIF act='bed-recycle' THEN
  -- Old coarse bins lack individual batch IDs. Retain the current schedule;
  -- this operation cannot mint credits or accelerate this tracked material.
  NULL;
 END IF;
 IF tracked OR act='bed-mulch-remove' THEN RETURN public.kq_medium_before_crop_recycling_v3(p_user_id,NULL,NULL); END IF;
 RETURN result;
END $$;
-- A private readout of actually posted receipts, not an estimated crop
-- ledger and not a second credit path.
ALTER FUNCTION public.kq_living_bed_snapshot(uuid) RENAME TO kq_living_bed_snapshot_before_recycling_v3;
CREATE FUNCTION public.kq_living_bed_snapshot(p_user uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE base jsonb:=public.kq_living_bed_snapshot_before_recycling_v3(p_user); p record; v record;
BEGIN
 FOR p IN SELECT zone_id FROM public.kq_bed_recycling_v3_policy WHERE user_id=p_user LOOP
  IF base#>ARRAY['beds',p.zone_id] IS NULL THEN CONTINUE; END IF;
  SELECT coalesce(jsonb_object_agg(i,pending),public.kq_resource_step(0)) pending,
   coalesce(jsonb_object_agg(i,released),public.kq_resource_step(0)) released, min(next_at) next_at
  INTO v FROM (
   SELECT i,coalesce(sum(CASE WHEN r.disposition IN ('kept','awaiting') THEN (r.points->>i)::bigint-(r.released->>i)::bigint ELSE 0 END),0) pending,
    coalesce(sum((r.released->>i)::bigint),0) released,min(CASE WHEN r.disposition='kept' THEN r.next_at END) next_at
   FROM unnest(ARRAY['n','p','k','mg']) i LEFT JOIN public.kq_bed_recycling_v3_receipts r
    ON r.user_id=p_user AND r.zone_id=p.zone_id GROUP BY i
  ) readings;
  base:=jsonb_set(base,ARRAY['beds',p.zone_id,'recyclingV3'],jsonb_build_object('pending',v.pending,'released',v.released,'nextAt',v.next_at,'awaiting',EXISTS(SELECT FROM public.kq_bed_recycling_v3_receipts r WHERE r.user_id=p_user AND r.zone_id=p.zone_id AND r.disposition='awaiting')));
 END LOOP;
 RETURN base;
END $$;
REVOKE ALL ON FUNCTION public.kq_living_bed_snapshot_before_recycling_v3(uuid),public.kq_living_bed_snapshot(uuid) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.kq_bed_recycling_v3_cutoff(uuid,text),public.rpc_kq_recycling_v3_cutoff(uuid,text),public.kq_capture_bed_magnesium_residue_legacy(uuid,uuid,text,jsonb),public.kq_capture_bed_magnesium_residue(uuid,uuid,text,jsonb),public.kq_bed_recycling_v3_tick(public.kq_living_beds,jsonb,timestamptz,int,int),public.kq_medium_before_crop_recycling_v3(uuid,uuid,jsonb),public.rpc_kq_medium(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb),public.rpc_kq_recycling_v3_cutoff(uuid,text) TO service_role;
COMMIT;
