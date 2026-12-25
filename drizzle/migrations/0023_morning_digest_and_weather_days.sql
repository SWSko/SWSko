-- Opt-in na ranný súhrn počasia pre domovský okres (predvolene vypnuté).
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS notif_morning boolean NOT NULL DEFAULT false;

GRANT SELECT (notif_morning), INSERT (notif_morning), UPDATE (notif_morning) ON public.profiles TO authenticated;

-- Archív počasia: denný súhrn (extrémy staníc, blesky, počty hlásení). Bez osobných údajov.
CREATE TABLE IF NOT EXISTS public.weather_days (
  day date PRIMARY KEY,
  data jsonb NOT NULL,
  significant boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS weather_days_significant_idx ON public.weather_days (day DESC) WHERE significant;

ALTER TABLE public.weather_days ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.weather_days TO anon, authenticated;
GRANT ALL ON public.weather_days TO service_role;

DROP POLICY IF EXISTS "Weather days are public" ON public.weather_days;
CREATE POLICY "Weather days are public" ON public.weather_days FOR SELECT USING (true);
