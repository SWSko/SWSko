CREATE TABLE public.cz_station_history (
  station_id text NOT NULL,
  station_name text NOT NULL,
  measured_at timestamptz NOT NULL,
  temp numeric,
  wind numeric,
  gust numeric,
  wind_dir numeric,
  humidity numeric,
  pressure numeric,
  rain numeric,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (station_id, measured_at)
);

CREATE INDEX cz_station_history_measured_at_idx ON public.cz_station_history (measured_at DESC);

GRANT SELECT ON public.cz_station_history TO anon;
GRANT SELECT ON public.cz_station_history TO authenticated;
GRANT ALL ON public.cz_station_history TO service_role;

ALTER TABLE public.cz_station_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Merania ceskych stanic su verejne"
ON public.cz_station_history
FOR SELECT
TO anon, authenticated
USING (true);