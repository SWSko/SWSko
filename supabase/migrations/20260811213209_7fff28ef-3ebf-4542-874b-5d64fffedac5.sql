ALTER TABLE public.station_history
  ADD COLUMN IF NOT EXISTS humidity numeric,
  ADD COLUMN IF NOT EXISTS pressure numeric,
  ADD COLUMN IF NOT EXISTS rain numeric,
  ADD COLUMN IF NOT EXISTS snow numeric,
  ADD COLUMN IF NOT EXISTS wind_dir numeric;

CREATE INDEX IF NOT EXISTS station_history_measured_at_idx ON public.station_history (measured_at);

CREATE TABLE IF NOT EXISTS public.station_records (
  station_id text PRIMARY KEY,
  station_name text NOT NULL,
  max_temp numeric,
  max_temp_at timestamptz,
  min_temp numeric,
  min_temp_at timestamptz,
  max_gust numeric,
  max_gust_at timestamptz,
  max_rain_day numeric,
  max_rain_date date,
  since_day date,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.station_records TO anon;
GRANT SELECT ON public.station_records TO authenticated;
GRANT ALL ON public.station_records TO service_role;

ALTER TABLE public.station_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Station records are publicly readable"
ON public.station_records FOR SELECT
USING (true);