BEGIN;
DO $$
DECLARE def text; anchor text:='  UPDATE public.kq_warehouse_layouts SET state=p_next_state,revision=revision+1,';
BEGIN
 def:=pg_get_functiondef('public.kq_warehouse_save_before_condition(uuid,uuid,jsonb,integer,jsonb,jsonb,integer)'::regprocedure);
 IF length(def)-length(replace(def,anchor,''))<>length(anchor)
  THEN RAISE EXCEPTION 'postharvest purchase identity anchor changed'; END IF;
 EXECUTE replace(def,anchor,$change$  PERFORM public.kq_postharvest_register_purchase(p_user_id,p_request_key,layout.state,p_next_state,p_cost_cents,charged,now());
$change$||anchor);
END $$;
COMMIT;
