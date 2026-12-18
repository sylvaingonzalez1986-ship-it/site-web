-- Archives preserve foreign keys and receipts, but no longer take part in the
-- player experience or future crop rotation. Separate column deliberately:
-- updating state would run the live root, crop, harvest and dryer triggers.
ALTER TABLE public.kq_runs
  ADD COLUMN beta_reset_archived boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.kq_runs.beta_reset_archived IS
  'Marks immutable pre-reset run evidence; exclude from gameplay and rotation.';
