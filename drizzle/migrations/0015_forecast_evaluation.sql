CREATE TABLE public.forecast_eval_forecasts (
  target_date date NOT NULL,
  station_id integer NOT NULL,
  model text NOT NULL,
  tmax numeric,
  tmin numeric,
  precip numeric,
  gust numeric,
  model_run text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (target_date, station_id, model)
);
GRANT ALL ON public.forecast_eval_forecasts TO service_role;
ALTER TABLE public.forecast_eval_forecasts ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.forecast_eval_observations (
  target_date date NOT NULL,
  station_id integer NOT NULL,
  station_name text NOT NULL,
  tmax numeric,
  tmin numeric,
  precip numeric,
  gust numeric,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (target_date, station_id)
);
GRANT ALL ON public.forecast_eval_observations TO service_role;
ALTER TABLE public.forecast_eval_observations ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.forecast_eval_forecasts IS 'Predpovede modelov na nasledujúci deň uložené o 23:00 (vyhodnotenie predpovedí, admin). Vietor v km/h, zrážky v mm.';
COMMENT ON TABLE public.forecast_eval_observations IS 'Skutočné denné hodnoty staníc SHMÚ k uloženým predpovediam. Vietor v km/h, zrážky v mm.';