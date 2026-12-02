BEGIN;

-- Purchase and hygiene receipts still use their original RPC. A successful
-- replay returns before these mutation helpers are reached.
CREATE OR REPLACE FUNCTION public.kq_warehouse_prepare_irrigation(p_user uuid,p_station text,p_zone text,p_quantities jsonb,p_plan jsonb,p_at timestamptz)
RETURNS void LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 RAISE EXCEPTION 'kq_irrigation_legacy';
END $$;
REVOKE ALL ON FUNCTION public.kq_warehouse_prepare_irrigation(uuid,text,text,jsonb,jsonb,timestamptz)
 FROM PUBLIC,anon,authenticated,service_role;

DO $migration$
DECLARE body text; anchor text;
BEGIN
 body:=pg_get_functiondef('public.kq_warehouse_consume_inputs(uuid,uuid,jsonb)'::regprocedure);
 anchor:='FOR item IN SELECT key,value::int AS amount FROM jsonb_each(public.kq_warehouse_quantities(p_quantities)) ORDER BY key LOOP';
 IF strpos(body,anchor)=0 THEN RAISE EXCEPTION 'legacy supply loop changed'; END IF;
 EXECUTE replace(body,anchor,anchor||$s$
  IF item.key IN ('WAREHOUSE-NUTRITION-BASE','WAREHOUSE-NUTRITION-SUPPLEMENT') AND item.amount>0 THEN
   RAISE EXCEPTION 'kq_irrigation_legacy';
  END IF;$s$);
 body:=pg_get_functiondef('public.kq_warehouse_launch_preparations(uuid,uuid,uuid[],jsonb,text)'::regprocedure);
 anchor:=$s$manual:=public.kq_warehouse_quantities(coalesce(p_selections->zone,'{}'::jsonb));$s$;
 IF strpos(body,anchor)=0 THEN RAISE EXCEPTION 'legacy seed selection changed'; END IF;
 EXECUTE replace(body,anchor,anchor||$s$
  IF coalesce((manual->>'WAREHOUSE-NUTRITION-BASE')::int,0)>0
    OR coalesce((manual->>'WAREHOUSE-NUTRITION-SUPPLEMENT')::int,0)>0
   THEN RAISE EXCEPTION 'kq_irrigation_legacy'; END IF;$s$);
END $migration$;
COMMIT;
