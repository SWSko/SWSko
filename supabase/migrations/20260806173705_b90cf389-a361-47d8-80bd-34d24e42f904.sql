CREATE TABLE public.lightning_strikes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  struck_at timestamptz NOT NULL,
  lat numeric NOT NULL,
  lon numeric NOT NULL,
  okres text,
  dedup_key text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.lightning_strikes TO anon;
GRANT SELECT ON public.lightning_strikes TO authenticated;
GRANT ALL ON public.lightning_strikes TO service_role;

ALTER TABLE public.lightning_strikes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Lightning strikes are publicly readable"
ON public.lightning_strikes FOR SELECT TO anon, authenticated USING (true);

CREATE INDEX idx_lightning_strikes_struck_at ON public.lightning_strikes (struck_at DESC);