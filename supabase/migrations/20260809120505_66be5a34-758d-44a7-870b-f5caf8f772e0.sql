CREATE TABLE public.wind_gusts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  station_id integer NOT NULL,
  station_name text NOT NULL,
  lat numeric NOT NULL,
  lon numeric NOT NULL,
  okres text,
  gust numeric NOT NULL,
  measured_at timestamp with time zone NOT NULL,
  dedup_key text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX wind_gusts_dedup_key_idx ON public.wind_gusts (dedup_key);
CREATE INDEX wind_gusts_measured_at_idx ON public.wind_gusts (measured_at DESC);

GRANT SELECT ON public.wind_gusts TO anon;
GRANT SELECT ON public.wind_gusts TO authenticated;
GRANT ALL ON public.wind_gusts TO service_role;

ALTER TABLE public.wind_gusts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Wind gusts are publicly readable"
  ON public.wind_gusts FOR SELECT TO anon, authenticated USING (true);

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS notif_wind boolean NOT NULL DEFAULT true;

SELECT cron.schedule(
  'cleanup-wind-gusts',
  '*/10 * * * *',
  $$ DELETE FROM public.wind_gusts WHERE measured_at < now() - interval '6 hours'; $$
);

SELECT cron.schedule(
  'poll-wind',
  '*/5 * * * *',
  $$
  select net.http_post(
    url:='https://project--e046680f-efc3-4883-92fd-1b6478cc64bd.lovable.app/api/public/hooks/wind-poll',
    headers:='{"Content-Type": "application/json"}'::jsonb,
    body:='{}'::jsonb,
    timeout_milliseconds:=30000
  );
  $$
);