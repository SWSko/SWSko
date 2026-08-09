CREATE TABLE public.daily_temp_extremes (
  day date PRIMARY KEY,
  max_temp numeric,
  max_name text,
  max_time timestamptz,
  min_temp numeric,
  min_name text,
  min_time timestamptz,
  processed_files text[] NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.daily_temp_extremes TO anon;
GRANT SELECT ON public.daily_temp_extremes TO authenticated;
GRANT ALL ON public.daily_temp_extremes TO service_role;

ALTER TABLE public.daily_temp_extremes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Denné extrémy sú verejné"
ON public.daily_temp_extremes
FOR SELECT
TO anon, authenticated
USING (true);