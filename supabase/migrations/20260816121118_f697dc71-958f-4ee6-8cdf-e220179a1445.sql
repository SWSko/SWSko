CREATE INDEX IF NOT EXISTS idx_station_history_station_measured ON public.station_history (station_id, measured_at DESC);
CREATE INDEX IF NOT EXISTS idx_station_history_measured ON public.station_history (measured_at DESC);
CREATE INDEX IF NOT EXISTS idx_lightning_strikes_struck ON public.lightning_strikes (struck_at DESC);
CREATE INDEX IF NOT EXISTS idx_wind_gusts_measured ON public.wind_gusts (measured_at DESC);
CREATE INDEX IF NOT EXISTS idx_wind_gusts_okres_measured ON public.wind_gusts (okres, measured_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_created ON public.reports (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_okres_created ON public.reports (okres, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_station_daily_extremes_day ON public.station_daily_extremes (day DESC);
CREATE INDEX IF NOT EXISTS idx_station_daily_extremes_station_day ON public.station_daily_extremes (station_id, day DESC);