BEGIN;

-- Keep the original RPC as the authoritative history/legacy path. Exact
-- historic buy replays are handled there without a new debit.
ALTER FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) RENAME TO kq_medium_before_fabric_retirement;
CREATE FUNCTION public.rpc_kq_medium(p_user_id uuid,p_request_key uuid,p_command jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE snapshot jsonb;
BEGIN
 IF p_command->>'action'='buy-pots' AND NOT EXISTS (
   SELECT FROM public.kq_medium_receipts r WHERE r.user_id=p_user_id AND r.request_key=p_request_key AND r.command=p_command
 ) THEN RAISE EXCEPTION 'kq_pot_retired'; END IF;
 snapshot:=public.kq_medium_before_fabric_retirement(p_user_id,p_request_key,p_command);
 IF jsonb_typeof(snapshot->'pots')='object' THEN
  snapshot:=jsonb_set(snapshot,'{pots,offers}','{}'::jsonb);
 END IF;
 RETURN snapshot;
END $$;
REVOKE ALL ON FUNCTION public.kq_medium_before_fabric_retirement(uuid,uuid,jsonb), public.rpc_kq_medium(uuid,uuid,jsonb)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_medium(uuid,uuid,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
