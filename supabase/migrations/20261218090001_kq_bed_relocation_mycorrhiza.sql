BEGIN;
SET LOCAL lock_timeout='5s';

-- The PBI wrapper delegates individual moves to this implementation.
-- Store the symbiosis projected at the same slot as the fauna and galleries.
DO $apply$
DECLARE
 body text:=pg_get_functiondef('public.kq_medium_before_pbi_withdrawal(uuid,uuid,jsonb)'::regprocedure);
 prior text:='mycelium=h.mycelium,';
BEGIN
 IF length(body)-length(replace(body,prior,''))<>length(prior) THEN
  RAISE EXCEPTION 'kq_bed_relocation_mycorrhiza_drift';
 END IF;
 EXECUTE replace(body,prior,prior||'mycorrhiza=h.mycorrhiza,');
END $apply$;
COMMIT;
