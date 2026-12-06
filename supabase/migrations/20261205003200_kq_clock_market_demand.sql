BEGIN;
SET LOCAL lock_timeout='5s';

-- Preserve the epoch and the current request ID at cutover. Historical
-- allowances and sale evidence use the same ordinal they already held.
CREATE FUNCTION public.kq_demand_period(p_at TIMESTAMPTZ,p_span NUMERIC,p_cutover TIMESTAMPTZ)
RETURNS BIGINT LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT floor(public.kq_game_elapsed_seconds('1970-01-01T00:00:00Z'::timestamptz,p_at,p_cutover)/p_span)::BIGINT;
$$;
CREATE FUNCTION public.kq_demand_boundary(p_index BIGINT,p_span NUMERIC,p_cutover TIMESTAMPTZ)
RETURNS TIMESTAMPTZ LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT public.kq_game_elapsed_deadline('1970-01-01T00:00:00Z'::timestamptz,p_index*p_span,p_cutover);
$$;
REVOKE ALL ON FUNCTION public.kq_demand_period(TIMESTAMPTZ,NUMERIC,TIMESTAMPTZ),
 public.kq_demand_boundary(BIGINT,NUMERIC,TIMESTAMPTZ) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION pg_temp.kq_clock_demand_patch(target REGPROCEDURE, before_text TEXT, after_text TEXT) RETURNS VOID
LANGUAGE plpgsql AS $$
DECLARE body TEXT:=pg_get_functiondef(target);
BEGIN
 IF (length(body)-length(replace(body,before_text,'')))/length(before_text)<>1
 THEN RAISE EXCEPTION 'clock_demand_definition_changed: % / %',target,before_text; END IF;
 EXECUTE replace(body,before_text,after_text);
END $$;

SELECT pg_temp.kq_clock_demand_patch('public.kq_business_advance_demand(uuid,timestamptz)',
 $a$elapsed:=EXTRACT(EPOCH FROM (p_until-a.demand_updated_at));$a$,
 $b$elapsed:=public.kq_game_elapsed_seconds(a.demand_updated_at,p_until,public.rpc_kq_game_clock_cutover());$b$);
SELECT pg_temp.kq_clock_demand_patch('public.kq_business_advance_demand(uuid,timestamptz)',
 $a$boosted:=GREATEST(0,EXTRACT(EPOCH FROM (LEAST(p_until,a.shop_paid_until,(a.advertising->>'endsAt')::TIMESTAMPTZ)-GREATEST(a.demand_updated_at,(a.advertising->>'startedAt')::TIMESTAMPTZ))));$a$,
 $b$boosted:=public.kq_game_elapsed_seconds(GREATEST(a.demand_updated_at,(a.advertising->>'startedAt')::TIMESTAMPTZ),
     LEAST(p_until,a.shop_paid_until,(a.advertising->>'endsAt')::TIMESTAMPTZ),public.rpc_kq_game_clock_cutover());$b$);

SELECT pg_temp.kq_clock_demand_patch('public.kq_customer_demand_remaining(uuid,text,timestamptz)',
 $a$floor(extract(epoch FROM p_at)/259200)::BIGINT$a$,
 $b$public.kq_demand_period(p_at,259200,public.rpc_kq_game_clock_cutover())$b$);
SELECT pg_temp.kq_clock_demand_patch('public.kq_customer_demand_snapshot(uuid,timestamptz)',
 $a$WITH moment AS (SELECT floor(extract(epoch FROM p_at)/259200)::BIGINT AS period)$a$,
 $b$WITH moment AS (SELECT public.kq_demand_period(p_at,259200,public.rpc_kq_game_clock_cutover()) AS period,
      public.rpc_kq_game_clock_cutover() AS cutover)$b$);
SELECT pg_temp.kq_clock_demand_patch('public.kq_customer_demand_snapshot(uuid,timestamptz)',
 $a$'startsAt',to_timestamp(period*259200),'endsAt',to_timestamp((period+1)*259200),$a$,
 $b$'startsAt',public.kq_demand_boundary(period,259200,cutover),'endsAt',public.kq_demand_boundary(period+1,259200,cutover),$b$);
SELECT pg_temp.kq_clock_demand_patch('public.kq_customer_demand_snapshot(uuid,timestamptz)',
 $a$p_at>=to_timestamp((period+1)*259200)-interval '24 hours'$a$,
 $b$public.kq_game_elapsed_seconds(p_at,public.kq_demand_boundary(period+1,259200,cutover),cutover)<=86400$b$);
SELECT pg_temp.kq_clock_demand_patch('public.kq_online_settle_until(uuid,timestamptz)',
 $a$next_at:=LEAST(next_at,to_timestamp((floor(extract(epoch FROM cursor_at)/259200)+1)*259200));$a$,
 $b$next_at:=LEAST(next_at,public.kq_demand_boundary(public.kq_demand_period(cursor_at,259200,cutover)+1,259200,cutover));$b$);

-- Each simulation bucket keeps its old ordinal, even when the real time
-- until the next bucket is shorter. This does not touch the social quota.
SELECT pg_temp.kq_clock_demand_patch('public.kq_commerce_refresh_period(uuid)',
 $a$c.growth_started_at+interval '24 hours'>now()$a$,
 $b$public.kq_game_elapsed_deadline(c.growth_started_at,86400,public.rpc_kq_game_clock_cutover())>now()$b$);
SELECT pg_temp.kq_clock_demand_patch('public.kq_commerce_demand_snapshot(uuid)',
 $a$c.growth_started_at+interval '24 hours'$a$,
 $b$public.kq_game_elapsed_deadline(c.growth_started_at,86400,public.rpc_kq_game_clock_cutover())$b$);
SELECT pg_temp.kq_clock_demand_patch('public.kq_online_settle_until(uuid,timestamptz)',
 $a$IF o.growth_day<>(cursor_at AT TIME ZONE 'UTC')::DATE THEN
   UPDATE public.kq_online_accounts SET growth_day=(cursor_at AT TIME ZONE 'UTC')::DATE$a$,
 $b$IF o.growth_day<>DATE '1970-01-01'+public.kq_demand_period(cursor_at,86400,cutover)::INTEGER THEN
   UPDATE public.kq_online_accounts SET growth_day=DATE '1970-01-01'+public.kq_demand_period(cursor_at,86400,cutover)::INTEGER$b$);
SELECT pg_temp.kq_clock_demand_patch('public.kq_online_settle_until(uuid,timestamptz)',
 $a$day_end:=((cursor_at AT TIME ZONE 'UTC')::DATE+1)::TIMESTAMP AT TIME ZONE 'UTC';$a$,
 $b$day_end:=public.kq_demand_boundary(public.kq_demand_period(cursor_at,86400,cutover)+1,86400,cutover);$b$);

-- Receipt validation no longer assumes civil speed. Save the clock evidence
-- on *new* matched orders only so historical rows remain byte-for-byte intact.
SELECT pg_temp.kq_clock_demand_patch('public.kq_online_dispatch(uuid,uuid,timestamptz)',
 $a$public.kq_customer_demand_request((offer->'customerDemand'->>'period')::BIGINT,'online')->'flavorCodes')$a$,
 $b$public.kq_customer_demand_request((offer->'customerDemand'->>'period')::BIGINT,'online')->'flavorCodes')
  ||CASE WHEN p_at>=public.rpc_kq_game_clock_cutover()
        THEN jsonb_build_object('gameClockCutoverAt',public.rpc_kq_game_clock_cutover()) ELSE '{}'::JSONB END$b$);
ALTER TABLE public.kq_online_sales DROP CONSTRAINT kq_online_sales_demand_shape;
ALTER TABLE public.kq_online_sales ADD CONSTRAINT kq_online_sales_demand_shape CHECK (
 customer_demand IS NULL OR (
  jsonb_typeof(customer_demand)='object'
  AND customer_demand ?& ARRAY['id','period','matchedFlavorCount','units','bonusPercent','flavorCodes']
  AND jsonb_typeof(customer_demand->'period')='number'
  AND customer_demand->'matchedFlavorCount' IN ('1'::JSONB,'2'::JSONB)
  AND (customer_demand->>'units')::INTEGER>0
  AND jsonb_typeof(customer_demand->'flavorCodes')='array'
  AND jsonb_array_length(customer_demand->'flavorCodes')=2
  AND (customer_demand->>'period')::BIGINT=public.kq_demand_period(occurred_at,259200,(customer_demand->>'gameClockCutoverAt')::TIMESTAMPTZ)
 )
) NOT VALID;
COMMIT;
