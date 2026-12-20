BEGIN;
SET LOCAL lock_timeout='5s';

CREATE FUNCTION public.kq_settle_companion_minerals_v1(p_user uuid,p_zone text,p_until timestamptz,p_limit integer,p_run uuid)
RETURNS jsonb LANGUAGE plpgsql SET search_path='' AS $$
DECLARE
 b public.kq_living_beds; j jsonb; stock jsonb; opening jsonb;
 state_after jsonb; previous jsonb; a jsonb; profile jsonb; carry jsonb; next_carry jsonb;
 remainder jsonb; demanded jsonb; taken jsonb; receipt_plants jsonb;
 cursor_at timestamptz; t timestamptz; clock_cut timestamptz;
 id text; nutrient text; increase int; used int:=0; wanted bigint; debit bigint; units bigint;
 zero jsonb:=public.kq_resource_step(0);
BEGIN
 IF p_until IS NULL OR NOT isfinite(p_until) OR p_until>statement_timestamp()
  OR p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 12 THEN RAISE EXCEPTION 'kq_companion_mineral_window'; END IF;
 SELECT * INTO b FROM public.kq_living_beds WHERE user_id=p_user AND zone_id=p_zone FOR UPDATE;
 IF NOT FOUND OR b.companion_mineral_at IS NULL THEN RETURN jsonb_build_object('status','disabled'); END IF;
 IF b.active_run IS DISTINCT FROM p_run THEN RETURN jsonb_build_object('status','active-crop'); END IF;
 cursor_at:=b.companion_mineral_at;
 -- Refuse instead of silently consuming simulated growth already compacted
 -- by another clock. The next orchestration patch must seal before changes.
 IF cursor_at IS DISTINCT FROM (b.companion_state->>'at')::timestamptz
  OR jsonb_typeof(b.companion_state->'plants') IS DISTINCT FROM 'array' THEN
  RETURN jsonb_build_object('status','unsealed-history');
 END IF;
 clock_cut:=public.rpc_kq_game_clock_cutover();
 j:=b.resource_ledger;
 carry:=coalesce(b.companion_mineral_carry,'{}');
 WHILE used<p_limit LOOP
  t:=public.kq_game_elapsed_deadline(cursor_at,14400,clock_cut);
  EXIT WHEN t>p_until;
  state_after:=public.kq_bed_companion_project(b.companion_state,t,b);
  IF (state_after->>'at')::timestamptz IS DISTINCT FROM t THEN RAISE EXCEPTION 'kq_companion_mineral_projector_drift'; END IF;
  opening:=j->'available'; stock:=opening;
  receipt_plants:='[]'; next_carry:='{}';
  FOR a IN SELECT value FROM jsonb_array_elements(state_after->'plants')
           WHERE value->>'container'='bed' AND value->>'stage'<>'senescent'
           ORDER BY (value->>'position')::int,value->>'id'
  LOOP
   id:=a->>'id';
   profile:=public.kq_companion_mineral_coefficients_v1(a->>'species');
   SELECT value INTO previous FROM jsonb_array_elements(b.companion_state->'plants')
    WHERE value->>'id'=id AND value->>'species'=a->>'species' AND value->>'container'='bed';
   IF profile IS NULL OR previous IS NULL OR id IS NULL THEN CONTINUE; END IF;
   increase:=greatest(0,(a->>'biomass')::int-(previous->>'biomass')::int);
   remainder:=zero; demanded:=zero; taken:=zero;
   FOREACH nutrient IN ARRAY ARRAY['n','p','k','mg'] LOOP
    units:=coalesce((carry#>>ARRAY[id,nutrient])::bigint,0) + increase*(profile->>nutrient)::bigint;
    wanted:=units/1000;
    debit:=least(wanted,(stock->>nutrient)::bigint);
    remainder:=jsonb_set(remainder,ARRAY[nutrient],to_jsonb(units%1000));
    demanded:=jsonb_set(demanded,ARRAY[nutrient],to_jsonb(wanted));
    taken:=jsonb_set(taken,ARRAY[nutrient],to_jsonb(debit));
   END LOOP;
   next_carry:=jsonb_set(next_carry,ARRAY[id],remainder);
   IF demanded<>zero THEN
    stock:=public.kq_resource_add(stock,taken,-1);
    receipt_plants:=receipt_plants||jsonb_build_array(jsonb_build_object(
     'id',id,'species',a->>'species','demand',demanded,'taken',taken));
   END IF;
  END LOOP;
  j:=j||jsonb_build_object('available',stock,'companionUptake',public.kq_resource_add(
   coalesce(j->'companionUptake',zero), public.kq_resource_add(opening,stock,-1)));
  INSERT INTO public.kq_bed_companion_mineral_receipts(user_id,zone_id,at_time,receipt)
   VALUES(p_user,p_zone,t,jsonb_build_object('version',1,'before',opening,'after',stock,'plants',receipt_plants));
  carry:=next_carry; cursor_at:=t; b.companion_state:=state_after;
  b.resource_ledger:=j; used:=used+1;
 END LOOP;
 IF used>0 THEN
  UPDATE public.kq_living_beds SET resource_ledger=j, companion_state=b.companion_state,
   companion_mineral_at=cursor_at, companion_mineral_carry=carry WHERE user_id=p_user AND zone_id=p_zone;
 END IF;
 RETURN jsonb_build_object('status','ok','ticks',used,'at',cursor_at);
END $$;

CREATE OR REPLACE FUNCTION public.kq_settle_rest_companion_minerals_v1(p_user uuid,p_zone text,p_until timestamptz,p_limit integer DEFAULT 12)
RETURNS jsonb LANGUAGE sql SET search_path='' AS $$
 SELECT public.kq_settle_companion_minerals_v1(p_user,p_zone,p_until,p_limit,NULL::uuid)
$$;

-- Both the culture RPC (before irrigation can move its cursor) and the
-- checkpoint trigger use the same idempotent seal. No API entry is exposed.
CREATE FUNCTION public.kq_seal_companion_mineral_boundary_v1(p_user uuid,p_zone text,p_run uuid,p_at timestamptz)
RETURNS boolean LANGUAGE plpgsql SET search_path='' AS $$
DECLARE b public.kq_living_beds; result jsonb; pass int;
BEGIN
 SELECT * INTO b FROM public.kq_living_beds WHERE user_id=p_user
  AND zone_id=p_zone AND active_run=p_run AND companion_mineral_at IS NOT NULL FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 IF p_at IS NULL OR p_at<b.companion_mineral_at THEN RAISE EXCEPTION 'kq_companion_mineral_stage_order'; END IF;
 FOR pass IN 1..21 LOOP
  result:=public.kq_settle_companion_minerals_v1(p_user,p_zone,p_at,12,p_run);
  IF result->>'status' IS DISTINCT FROM 'ok' THEN
   RAISE EXCEPTION 'kq_companion_mineral_checkpoint: %',result->>'status';
  END IF;
  IF (result->>'ticks')::int<12 THEN RETURN true; END IF;
 END LOOP;
 RAISE EXCEPTION 'kq_companion_mineral_catchup_bound';
END $$;

-- Run this before all existing root checkpoints, but only on the same
-- server-owned reconciliation update as those checkpoints.
CREATE FUNCTION public.kq_companion_minerals_before_root_v1() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 idx int; event jsonb; openings int:=0; stage_at timestamptz;
BEGIN
 IF OLD.status<>'active' OR OLD.campaign_id IS NOT NULL OR OLD.warehouse_zone_id IS NULL
  OR current_setting('kq.culture_cycle_settling',true) IS DISTINCT FROM OLD.id::text
  OR OLD.state#>'{cultureCycle,rootNitrogenVersion}' IS DISTINCT FROM '1'
  OR OLD.state#>'{cultureCycle,rootPKVersion}' IS DISTINCT FROM '1'
  OR OLD.state#>'{cultureCycle,rootMgVersion}' IS DISTINCT FROM '1' THEN RETURN NEW; END IF;
 FOR idx IN 0..3 LOOP
  event:=NEW.state#>ARRAY['cultureCycle','events',idx::text];
  IF OLD.state#>>ARRAY['cultureCycle','events',idx::text,'status']='upcoming'
   AND OLD.state#>ARRAY['cultureCycle','events',idx::text,'rootNitrogen'] IS NULL
   AND event->>'status'='available' THEN
   openings:=openings+1; stage_at:=(event->>'openedAt')::timestamptz;
  END IF;
 END LOOP;
 IF openings=0 THEN RETURN NEW; END IF;
 IF openings<>1 THEN
  -- The authoritative RPC opens one dated boundary per write. Fail an
  -- unsupported batch only for opt-in runs; preserve all legacy behaviour.
  IF EXISTS(SELECT FROM public.kq_living_beds WHERE user_id=OLD.user_id
   AND zone_id=OLD.warehouse_zone_id AND active_run=OLD.id AND companion_mineral_at IS NOT NULL) THEN
   RAISE EXCEPTION 'kq_companion_mineral_stage_order';
  END IF;
 ELSE
  PERFORM public.kq_seal_companion_mineral_boundary_v1(OLD.user_id,OLD.warehouse_zone_id,OLD.id,stage_at);
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER a0_kq_companion_minerals_before_root BEFORE UPDATE OF state ON public.kq_runs
 FOR EACH ROW EXECUTE FUNCTION public.kq_companion_minerals_before_root_v1();

DO $verify$
DECLARE
 fn regprocedure; def text; needle text; replacement text;
BEGIN
 FOR fn,needle,replacement IN SELECT * FROM (VALUES
 ('public.rpc_kq_settle_culture_cycle(uuid,uuid,timestamptz,text,integer,timestamptz,jsonb)'::regprocedure,
  $s$  SELECT state INTO plan FROM public.kq_warehouse_layouts WHERE user_id=p_user_id;$s$,
  $s$  IF p_step='open' AND p_index<4 AND r.warehouse_zone_id IS NOT NULL
    AND r.state#>'{cultureCycle,rootNitrogenVersion}'='1'
    AND r.state#>'{cultureCycle,rootPKVersion}'='1'
    AND r.state#>'{cultureCycle,rootMgVersion}'='1' THEN
   PERFORM public.kq_seal_companion_mineral_boundary_v1(r.user_id,r.warehouse_zone_id,r.id,p_at);
  END IF;
  SELECT state INTO plan FROM public.kq_warehouse_layouts WHERE user_id=p_user_id;$s$),
 ('public.kq_root_nitrogen_checkpoint()'::regprocedure,
  $s$available:=CASE WHEN i=0 THEN (bed.resource_ledger#>>'{available,n}')::int ELSE (previous->>'remaining')::int END;$s$,
  $s$available:=CASE WHEN i=0 OR bed.companion_mineral_at IS NOT NULL
     THEN (bed.resource_ledger#>>'{available,n}')::int ELSE (previous->>'remaining')::int END;$s$),
 ('public.kq_root_pk_checkpoint()'::regprocedure,
  $s$  -- A legacy baseline may postdate an overdue checkpoint.$s$,
  $s$  IF i>0 AND b.companion_mineral_at IS NOT NULL THEN
   previous:=jsonb_set(jsonb_set(previous,'{p,remaining}',j#>'{available,p}'),'{k,remaining}',j#>'{available,k}');
  END IF;
  -- A legacy baseline may postdate an overdue checkpoint.$s$),
 ('public.kq_root_mg_checkpoint()'::regprocedure,
  $s$initial_reserve int; delivered_points$s$,
  $s$initial_reserve int; uses_shared boolean; delivered_points$s$),
 ('public.kq_root_mg_checkpoint()'::regprocedure,
  $s$SELECT (b.resource_ledger#>>'{available,mg}')::int INTO initial_reserve$s$,
  $s$SELECT (b.resource_ledger#>>'{available,mg}')::int,b.companion_mineral_at IS NOT NULL INTO initial_reserve,uses_shared$s$),
 ('public.kq_root_mg_checkpoint()'::regprocedure,
  $s$  IF previous IS NULL THEN CONTINUE; END IF;$s$,
  $s$  IF previous IS NULL THEN CONTINUE; END IF;
  IF i>0 AND uses_shared THEN
   previous:=jsonb_set(previous,'{remaining}',to_jsonb(initial_reserve));
  END IF;$s$)
 ) changes(fn,needle,replacement)
 LOOP
  def:=pg_get_functiondef(fn);
  IF length(def)-length(replace(def,needle,''))<>length(needle) THEN
   RAISE EXCEPTION 'kq_companion_mineral_root_drift: % / %',fn,needle;
  END IF;
  EXECUTE replace(def,needle,replacement);
 END LOOP;
END $verify$;
REVOKE ALL ON FUNCTION public.kq_companion_minerals_before_root_v1(),
 public.kq_seal_companion_mineral_boundary_v1(uuid,text,uuid,timestamptz),
 public.kq_settle_companion_minerals_v1(uuid,text,timestamptz,integer,uuid),
 public.kq_settle_rest_companion_minerals_v1(uuid,text,timestamptz,integer)
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
