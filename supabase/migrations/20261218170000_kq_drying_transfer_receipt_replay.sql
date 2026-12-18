BEGIN;
SET LOCAL lock_timeout = '5s';

-- Preserve the stored receipt, stock, locks and deadlines. The response alone
-- distinguishes the first transfer from recovery in another tab or session.
DO $$
DECLARE
  body text;
  replay_anchor constant text := 'RETURN lot.state->''dryingTransfer'';';
  first_anchor constant text := 'RETURN receipt;';
BEGIN
  body := pg_get_functiondef('public.rpc_kq_transfer_dried_lot(uuid,uuid)'::regprocedure);
  IF array_length(string_to_array(body,replay_anchor),1) <> 2
    OR array_length(string_to_array(body,first_anchor),1) <> 2 THEN
    RAISE EXCEPTION 'drying_transfer_receipt_guard_changed';
  END IF;
  body := replace(body,replay_anchor,
    'RETURN (lot.state->''dryingTransfer'') || jsonb_build_object(''replayed'',true);');
  body := replace(body,first_anchor,
    'RETURN receipt || jsonb_build_object(''replayed'',false);');
  EXECUTE body;
END $$;

REVOKE ALL ON FUNCTION public.rpc_kq_transfer_dried_lot(uuid,uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.rpc_kq_transfer_dried_lot(uuid,uuid) TO service_role;
COMMIT;
