-- lovable-cron-fallback-reviewed: 48 runs/day; GeoSphere TAWES has no push feed, 30-min polling matches the agreed Austrian refresh and drives frost/wind auto reports
CREATE TABLE public.at_station_history (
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

GRANT SELECT ON public.at_station_history TO anon;
GRANT SELECT ON public.at_station_history TO authenticated;
GRANT ALL ON public.at_station_history TO service_role;

ALTER TABLE public.at_station_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Austrian station history is public" ON public.at_station_history
FOR SELECT USING (true);

CREATE INDEX at_station_history_measured_at_idx ON public.at_station_history (measured_at DESC);

SELECT cron.schedule(
  'poll-at-stations',
  '*/30 * * * *',
  $$
  select net.http_post(
    url:='https://project--e046680f-efc3-4883-92fd-1b6478cc64bd.lovable.app/api/public/hooks/at-stations-poll',
    headers:=jsonb_build_object('Content-Type','application/json','x-cron-secret',(select key from public.cron_keys where name='cron')),
    body:='{}'::jsonb,
    timeout_milliseconds:=120000
  );
  $$
);

SELECT cron.schedule(
  'cleanup-at-station-history',
  '27 * * * *',
  $$DELETE FROM public.at_station_history WHERE measured_at < now() - interval '48 hours';$$
);