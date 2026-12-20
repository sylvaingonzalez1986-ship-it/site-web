BEGIN;
SET LOCAL lock_timeout='5s';

-- A witness is growth from the physical projector, not a mineral allocation.
-- It remains valid if a plant is pruned or removed after this time.
CREATE FUNCTION public.kq_companion_growth_witness_v1(before_plants jsonb,after_plants jsonb)
RETURNS jsonb LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object(
   'id',a->>'id','species',a->>'species',
   'increase',greatest(0,(a->>'biomass')::int-(b->>'biomass')::int))
   ORDER BY (a->>'position')::int,a->>'id'),'[]'::jsonb)
 FROM jsonb_array_elements(after_plants) a
 JOIN jsonb_array_elements(before_plants) b ON b->>'id'=a->>'id' AND b->>'species'=a->>'species'
 WHERE a->>'container'='bed' AND b->>'container'='bed' AND a->>'stage'<>'senescent'
$$;

DO $projector$
DECLARE fn regprocedure:='public.kq_bed_companion_project(jsonb,timestamptz,public.kq_living_beds)'::regprocedure;
 def text:=pg_get_functiondef(fn); needle text; replacement text;
BEGIN
 FOR needle,replacement IN SELECT * FROM (VALUES
 ('a jsonb; plants jsonb:=state->''plants''; out_plants jsonb; cfg jsonb;',
  $s$a jsonb; plants jsonb:=state->'plants'; out_plants jsonb; cfg jsonb;
 mineral_trace jsonb:=CASE WHEN b.companion_mineral_at IS NOT NULL THEN coalesce(state->'mineralIntervals','{}') END;$s$),
 ('  plants:=out_plants;',
  $s$  IF mineral_trace IS NOT NULL AND sample_at>b.companion_mineral_at THEN
   mineral_trace:=jsonb_set(mineral_trace,ARRAY[extract(epoch FROM sample_at)::text],
    public.kq_companion_growth_witness_v1(plants,out_plants));
  END IF;
  plants:=out_plants;$s$),
 ('AND fresh=0 AND fragments=0;',
  'AND fresh=0 AND fragments=0 AND mineral_trace IS NULL;'),
 ($s$RETURN state||jsonb_build_object('at',public.kq_game_elapsed_deadline(anchor_at,floor(elapsed/14400)*14400,cut),$s$,
  $s$RETURN (CASE WHEN mineral_trace IS NULL THEN state ELSE state||jsonb_build_object('mineralIntervals',mineral_trace) END)
  ||jsonb_build_object('at',public.kq_game_elapsed_deadline(anchor_at,
    CASE WHEN mineral_trace IS NULL THEN floor(elapsed/14400) ELSE days END*14400,cut),$s$)
 ) changes(needle,replacement)
 LOOP
  IF length(def)-length(replace(def,needle,''))<>length(needle) THEN
   RAISE EXCEPTION 'kq_companion_growth_projector_drift: %',needle;
  END IF;
  def:=replace(def,needle,replacement);
 END LOOP;
 EXECUTE def;
END $projector$;

DO $settlement$
DECLARE fn regprocedure:='public.kq_settle_companion_minerals_v1(uuid,text,timestamptz,integer,uuid)'::regprocedure;
 def text:=pg_get_functiondef(fn); needle text; replacement text;
BEGIN
 FOR needle,replacement IN SELECT * FROM (VALUES
 ('state_after jsonb; previous jsonb; a jsonb; profile jsonb; carry jsonb; next_carry jsonb;',
  'state_after jsonb; witness jsonb; a jsonb; profile jsonb; carry jsonb; next_carry jsonb; trace_key text; physical_at timestamptz;'),
 ($s$IF cursor_at IS DISTINCT FROM (b.companion_state->>'at')::timestamptz
  OR jsonb_typeof(b.companion_state->'plants') IS DISTINCT FROM 'array' THEN$s$,
  $s$IF (b.companion_state->>'at')::timestamptz IS NULL
  OR cursor_at>(b.companion_state->>'at')::timestamptz
  OR jsonb_typeof(b.companion_state->'plants') IS DISTINCT FROM 'array' THEN$s$),
 ($s$  state_after:=public.kq_bed_companion_project(b.companion_state,t,b);
  IF (state_after->>'at')::timestamptz IS DISTINCT FROM t THEN RAISE EXCEPTION 'kq_companion_mineral_projector_drift'; END IF;$s$,
  $s$  trace_key:=extract(epoch FROM t)::text;
  physical_at:=(b.companion_state->>'at')::timestamptz;
  IF physical_at>=t THEN
   -- Another action advanced the physical model first. Only the exact
   -- witness from that projection may be spent; absence is not zero.
   state_after:=b.companion_state;
   witness:=state_after#>ARRAY['mineralIntervals',trace_key];
   IF jsonb_typeof(witness) IS DISTINCT FROM 'array' THEN
    IF used=0 THEN RETURN jsonb_build_object('status','unsealed-history'); END IF;
    RAISE EXCEPTION 'kq_companion_mineral_missing_witness';
   END IF;
  ELSIF physical_at=cursor_at THEN
   state_after:=public.kq_bed_companion_project(b.companion_state,t,b);
   IF (state_after->>'at')::timestamptz IS DISTINCT FROM t THEN RAISE EXCEPTION 'kq_companion_mineral_projector_drift'; END IF;
   witness:=public.kq_companion_growth_witness_v1(b.companion_state->'plants',state_after->'plants');
  ELSE
   IF used=0 THEN RETURN jsonb_build_object('status','unsealed-history'); END IF;
   RAISE EXCEPTION 'kq_companion_mineral_missing_witness';
  END IF;
  state_after:=state_after#-ARRAY['mineralIntervals',trace_key];$s$),
 ($s$  FOR a IN SELECT value FROM jsonb_array_elements(state_after->'plants')
           WHERE value->>'container'='bed' AND value->>'stage'<>'senescent'
           ORDER BY (value->>'position')::int,value->>'id'
  LOOP
   id:=a->>'id';
   profile:=public.kq_companion_mineral_coefficients_v1(a->>'species');
   SELECT value INTO previous FROM jsonb_array_elements(b.companion_state->'plants')
    WHERE value->>'id'=id AND value->>'species'=a->>'species' AND value->>'container'='bed';
   IF profile IS NULL OR previous IS NULL OR id IS NULL THEN CONTINUE; END IF;
   increase:=greatest(0,(a->>'biomass')::int-(previous->>'biomass')::int);$s$,
  $s$  FOR a IN SELECT value FROM jsonb_array_elements(witness) LOOP
   id:=a->>'id';
   profile:=public.kq_companion_mineral_coefficients_v1(a->>'species');
   IF profile IS NULL OR id IS NULL THEN CONTINUE; END IF;
   increase:=(a->>'increase')::int;$s$)
 ) changes(needle,replacement)
 LOOP
  IF length(def)-length(replace(def,needle,''))<>length(needle) THEN
   RAISE EXCEPTION 'kq_companion_growth_settlement_drift: %',needle;
  END IF;
  def:=replace(def,needle,replacement);
 END LOOP;
 EXECUTE def;
END $settlement$;
REVOKE ALL ON FUNCTION public.kq_companion_growth_witness_v1(jsonb,jsonb),
 public.kq_bed_companion_project(jsonb,timestamptz,public.kq_living_beds),
 public.kq_settle_companion_minerals_v1(uuid,text,timestamptz,integer,uuid)
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
