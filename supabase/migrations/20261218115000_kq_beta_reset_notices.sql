-- A row is written only at the end of a verified, committed beta reset.
-- No data is inserted by installation of this schema.
CREATE TABLE public.kq_beta_reset_notices (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  version text NOT NULL CHECK (version ~ '^[a-z0-9][a-z0-9-]{0,63}$'),
  reset_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.kq_beta_reset_notices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_beta_reset_notices FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.kq_beta_reset_notices TO service_role;
