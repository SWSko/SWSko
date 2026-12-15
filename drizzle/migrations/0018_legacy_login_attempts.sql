-- Neúspešné pokusy o prihlásenie starým heslom (obmedzenie hádania hesiel). Zapisuje a číta len server (service role).
CREATE TABLE IF NOT EXISTS public.legacy_login_attempts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

REVOKE ALL ON public.legacy_login_attempts FROM anon, authenticated;
GRANT ALL ON public.legacy_login_attempts TO service_role;

ALTER TABLE public.legacy_login_attempts ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_legacy_login_attempts_key_created
  ON public.legacy_login_attempts (key, created_at DESC);
