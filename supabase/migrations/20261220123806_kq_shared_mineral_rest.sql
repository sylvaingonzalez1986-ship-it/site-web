BEGIN;
SET LOCAL lock_timeout='5s';

-- No backfill or default enrolment. Version 1 accepts only passage through a
-- continuous, rooted resting-bed history. No call from reads or gameplay yet.
ALTER TABLE public.kq_living_beds
 ADD COLUMN companion_mineral_at timestamptz,
 ADD COLUMN companion_mineral_carry jsonb;

CREATE TABLE public.kq_bed_companion_mineral_receipts (
 user_id uuid NOT NULL,
 zone_id text NOT NULL,
 at_time timestamptz NOT NULL,
 receipt jsonb NOT NULL,
 PRIMARY KEY (user_id,zone_id,at_time),
 FOREIGN KEY (user_id,zone_id) REFERENCES public.kq_living_beds(user_id,zone_id) ON DELETE CASCADE
);
ALTER TABLE public.kq_bed_companion_mineral_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_bed_companion_mineral_receipts FROM PUBLIC,anon,authenticated,service_role;

-- The existing conservation CHECK continues to refer to this function.
-- Companion uptake is a cumulative destination, not current live biomass.
CREATE OR REPLACE FUNCTION public.kq_resource_valid(j jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 SELECT coalesce(j->>'version'='1' AND
  public.kq_resource_add(j->'opening',j->'inputs') =
  public.kq_resource_add(public.kq_resource_add(j->'available',j->'slow'),
                         public.kq_resource_add(public.kq_resource_add(j->'plant',j->'exports'),
                          public.kq_resource_add(
                           coalesce(j->'companionUptake',public.kq_resource_step(0)),
                           jsonb_build_object('n',j->'savedN','p',0,'k',0,'mg',0))))
  AND (j->>'savedN')::bigint>=0 AND (j->>'savedN')::bigint%12=0
  AND (SELECT bool_and(coalesce((j->bucket->>i)::bigint>=0,false))
       FROM unnest(ARRAY['opening','inputs','available','slow','plant','exports']) bucket
       CROSS JOIN unnest(ARRAY['n','p','k','mg']) i)
  AND (NOT (j ? 'companionUptake') OR
       (SELECT bool_and(coalesce((j->'companionUptake'->>i)::bigint>=0,false))
        FROM unnest(ARRAY['n','p','k','mg']) i)),false)
$$;

-- Experimental game milli-points for a positive biomass point, not measured doses.
CREATE FUNCTION public.kq_companion_mineral_coefficients_v1(species text) RETURNS jsonb
LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 SELECT CASE species
  WHEN 'basil'        THEN '{"n":180,"p":55,"k":155,"mg":37}'
  WHEN 'alyssum'      THEN '{"n":120,"p":45,"k":105,"mg":29}'
  WHEN 'thyme'        THEN '{"n":100,"p":34,"k":90,"mg":29}'
  WHEN 'marigold'     THEN '{"n":150,"p":51,"k":138,"mg":37}'
  WHEN 'white-clover' THEN '{"n":140,"p":47,"k":115,"mg":31}'
 END::jsonb
$$;

CREATE FUNCTION public.kq_settle_rest_companion_minerals_v1(p_user uuid,p_zone text,p_until timestamptz,p_limit integer DEFAULT 12)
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
 IF b.active_run IS NOT NULL THEN RETURN jsonb_build_object('status','active-crop'); END IF;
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

REVOKE ALL ON FUNCTION public.kq_resource_valid(jsonb),
 public.kq_companion_mineral_coefficients_v1(text),
 public.kq_settle_rest_companion_minerals_v1(uuid,text,timestamptz,integer)
 FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
