-- Denné klimatologické údaje slovenských staníc od januára 2025 (asi 100 staníc, 37-tisíc riadkov za rok)
-- Rozvrh úlohy station-climate-import sa zakladá v Lovable nástrojom create_http_schedule (HTTP úlohy sa z SQL vytvárať nedajú).
CREATE TABLE IF NOT EXISTS public.station_climate_daily (
  station_id integer NOT NULL,
  day date NOT NULL,
  tmax real,
  tmin real,
  tavg real,
  precip real,
  sun real,
  snow smallint,
  PRIMARY KEY (station_id, day)
);
ALTER TABLE public.station_climate_daily ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.station_climate_daily FROM anon, authenticated;
GRANT SELECT ON public.station_climate_daily TO anon, authenticated;
GRANT ALL ON public.station_climate_daily TO service_role;
DROP POLICY IF EXISTS "Station climate is public" ON public.station_climate_daily;
CREATE POLICY "Station climate is public" ON public.station_climate_daily
  FOR SELECT TO anon, authenticated USING (true);
