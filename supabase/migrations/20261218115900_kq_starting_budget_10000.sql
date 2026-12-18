BEGIN;

-- Opening capital for wallets created after this migration; no re-credit of
-- existing players. The replay engine and workshop demonstration are separate.
ALTER TABLE public.kq_equipment_wallets
  ALTER COLUMN cash_cents SET DEFAULT 1000000;

COMMIT;
