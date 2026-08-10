CREATE TABLE public.station_daily_extremes (
  day date NOT NULL,
  station_id integer NOT NULL,
  station_name text NOT NULL,
  lat numeric,
  lon numeric,
  max_temp numeric,
  max_time timestamp with time zone,
  min_temp numeric,
  min_time timestamp with time zone,
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY (day, station_id)
);

CREATE INDEX idx_station_daily_extremes_day ON public.station_daily_extremes (day DESC);

GRANT SELECT ON public.station_daily_extremes TO anon;
GRANT SELECT ON public.station_daily_extremes TO authenticated;
GRANT ALL ON public.station_daily_extremes TO service_role;

ALTER TABLE public.station_daily_extremes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read station daily extremes"
ON public.station_daily_extremes
FOR SELECT
USING (true);