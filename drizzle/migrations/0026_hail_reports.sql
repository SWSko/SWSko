-- Mapa krúp v administrácii. Zapisuje a číta len server (service role) po kontrole roly.
-- Fotka je názov súboru v súkromnom buckete snow-photos, priečinok hail/. Záznamy sa samy nemažú.
CREATE TABLE IF NOT EXISTS public.hail_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  place text NOT NULL CHECK (char_length(place) BETWEEN 2 AND 120),
  okres text,
  lat double precision NOT NULL,
  lon double precision NOT NULL,
  size_cm numeric(4,1) NOT NULL CHECK (size_cm > 0 AND size_cm <= 25),
  observed_on date,
  observed_time text CHECK (observed_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  photo text,
  author text,
  created_at timestamptz NOT NULL DEFAULT now()
);

REVOKE ALL ON public.hail_reports FROM anon, authenticated;
GRANT ALL ON public.hail_reports TO service_role;
ALTER TABLE public.hail_reports ENABLE ROW LEVEL SECURITY;
