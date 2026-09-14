CREATE TABLE public.pl_station_history (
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
GRANT SELECT ON public.pl_station_history TO anon, authenticated;
GRANT ALL ON public.pl_station_history TO service_role;
ALTER TABLE public.pl_station_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read PL station history" ON public.pl_station_history FOR SELECT USING (true);
CREATE INDEX idx_pl_station_history_measured ON public.pl_station_history (measured_at DESC);

CREATE TABLE public.hu_station_history (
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
GRANT SELECT ON public.hu_station_history TO anon, authenticated;
GRANT ALL ON public.hu_station_history TO service_role;
ALTER TABLE public.hu_station_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read HU station history" ON public.hu_station_history FOR SELECT USING (true);
CREATE INDEX idx_hu_station_history_measured ON public.hu_station_history (measured_at DESC);