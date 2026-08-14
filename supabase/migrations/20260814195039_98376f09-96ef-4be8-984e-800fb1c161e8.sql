CREATE TABLE IF NOT EXISTS public.cron_keys (
  name TEXT PRIMARY KEY,
  key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT ALL ON public.cron_keys TO service_role;

ALTER TABLE public.cron_keys ENABLE ROW LEVEL SECURITY;

INSERT INTO public.cron_keys (name, key)
VALUES ('default', encode(gen_random_bytes(32), 'hex'))
ON CONFLICT (name) DO NOTHING;