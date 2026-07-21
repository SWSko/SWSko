ALTER TABLE public.forecasts ADD COLUMN IF NOT EXISTS legacy_data jsonb;
ALTER TABLE public.forecasts ADD COLUMN IF NOT EXISTS author_name text;