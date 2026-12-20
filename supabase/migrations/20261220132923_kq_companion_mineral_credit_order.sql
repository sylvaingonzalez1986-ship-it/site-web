BEGIN;
SET LOCAL lock_timeout='5s';

ALTER TABLE public.kq_living_beds ADD COLUMN companion_mineral_credit_fences jsonb;

CREATE FUNCTION public.kq_record_companion_mineral_credit_v1(p_credits jsonb,p_cursor timestamptz,p_at timestamptz,p_points jsonb)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE WHEN p_cursor IS NOT NULL AND p_at>p_cursor AND p_points<>public.kq_resource_step(0)
  THEN coalesce(p_credits,'[]')||jsonb_build_array(jsonb_build_object('at',p_at,'points',p_points))
  ELSE p_credits END
$$;

CREATE FUNCTION public.kq_companion_points_after_v1(p_credits jsonb,p_at timestamptz)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT jsonb_object_agg(i,coalesce(amount,0))
 FROM unnest(ARRAY['n','p','k','mg']) i LEFT JOIN LATERAL (
  SELECT sum((entry->'points'->>i)::bigint) amount FROM jsonb_array_elements(coalesce(p_credits,'[]')) entry
  WHERE (entry->>'at')::timestamptz>p_at
 ) totals ON true
$$;

DO $apply$
DECLARE fn regprocedure; def text; needle text; replacement text;
BEGIN
 FOR fn,needle,replacement IN SELECT * FROM (VALUES
 ('public.kq_bed_resource_transition()'::regprocedure,
  $s$  earned:=public.kq_resource_pending(OLD,'infinity');$s$,
  $s$  earned:=public.kq_resource_pending(OLD,'infinity');
  NEW.companion_mineral_credit_fences:=public.kq_record_companion_mineral_credit_v1(
   NEW.companion_mineral_credit_fences,OLD.companion_mineral_at,clock_timestamp(),earned);$s$),
 ('public.kq_bed_resource_transition()'::regprocedure,
  $s$   s:=public.kq_resource_add(s,earned,-1);$s$,
  $s$   NEW.companion_mineral_credit_fences:=public.kq_record_companion_mineral_credit_v1(
    NEW.companion_mineral_credit_fences,OLD.companion_mineral_at,clock_timestamp(),earned);
   s:=public.kq_resource_add(s,earned,-1);$s$),
 ('public.kq_bed_resource_transition()'::regprocedure,
  $s$  earned:=public.kq_resource_step(2);$s$,
  $s$  earned:=public.kq_resource_step(2);
  NEW.companion_mineral_credit_fences:=public.kq_record_companion_mineral_credit_v1(
   NEW.companion_mineral_credit_fences,OLD.companion_mineral_at,OLD.feed_ready_at,earned);$s$),
 ('public.kq_settle_companion_minerals_v1(uuid,text,timestamptz,integer,uuid)'::regprocedure,
  $s$opening jsonb;$s$, $s$opening jsonb; reserved jsonb;$s$),
 ('public.kq_settle_companion_minerals_v1(uuid,text,timestamptz,integer,uuid)'::regprocedure,
  $s$  opening:=j->'available'; stock:=opening;$s$,
  $s$  opening:=j->'available'; stock:=opening;
  reserved:=public.kq_companion_points_after_v1(b.companion_mineral_credit_fences,t);$s$),
 ('public.kq_settle_companion_minerals_v1(uuid,text,timestamptz,integer,uuid)'::regprocedure,
  $s$debit:=least(wanted,(stock->>nutrient)::bigint);$s$,
  $s$debit:=least(wanted,greatest(0,(stock->>nutrient)::bigint-(reserved->>nutrient)::bigint));$s$),
 ('public.kq_settle_companion_minerals_v1(uuid,text,timestamptz,integer,uuid)'::regprocedure,
  $s$   companion_mineral_at=cursor_at, companion_mineral_carry=carry WHERE user_id=p_user AND zone_id=p_zone;$s$,
  $s$   companion_mineral_at=cursor_at, companion_mineral_carry=carry,
   companion_mineral_credit_fences=(SELECT jsonb_agg(entry) FROM jsonb_array_elements(
     coalesce(b.companion_mineral_credit_fences,'[]')) entry WHERE (entry->>'at')::timestamptz>cursor_at)
   WHERE user_id=p_user AND zone_id=p_zone;$s$),
 ('public.rpc_kq_rest_companion_minerals_due(integer)'::regprocedure,
  $s$   r:=public.kq_settle_rest_companion_minerals_v1(b.user_id,b.zone_id,anchor,4);$s$,
  $s$   -- Materialize a matured purchased refill once, under the same bed
   -- lock; the existing resource transition records its effective date.
   IF b.feed_credit=2 AND b.feed_ready_at<=anchor THEN
    UPDATE public.kq_living_beds SET reserve=least(4,reserve+feed_credit),
     feed_ready_at=NULL,revision=revision+1 WHERE user_id=b.user_id AND zone_id=b.zone_id;
   END IF;
   r:=public.kq_settle_rest_companion_minerals_v1(b.user_id,b.zone_id,anchor,4);$s$)
 ) changes(fn,needle,replacement)
 LOOP
  def:=pg_get_functiondef(fn);
  IF length(def)-length(replace(def,needle,''))<>length(needle) THEN
   RAISE EXCEPTION 'kq_companion_mineral_credit_order_drift: % / %',fn,needle;
  END IF;
  EXECUTE replace(def,needle,replacement);
 END LOOP;
END $apply$;
REVOKE ALL ON FUNCTION public.kq_record_companion_mineral_credit_v1(jsonb,timestamptz,timestamptz,jsonb),
 public.kq_companion_points_after_v1(jsonb,timestamptz) FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
