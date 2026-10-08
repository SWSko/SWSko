CREATE TABLE public.weather_data_cache (
  cache_key TEXT PRIMARY KEY,
  payload JSONB NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT ALL ON public.weather_data_cache TO service_role;

ALTER TABLE public.weather_data_cache ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.weather_data_cache IS 'Server-managed shared cache for derived public weather datasets; direct client access is intentionally blocked by RLS.';