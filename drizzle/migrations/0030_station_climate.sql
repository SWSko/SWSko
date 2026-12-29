-- lovable-cron-fallback-reviewed: mesačné údaje staníc zo SHMÚ, 6 krátkych behov v noci (keď nie je nič nové, len prečíta zoznam mesiacov)
-- Pozor na poradie: najprv zverejniť web (Publish), až potom spustiť túto migráciu.
-- Denné klimatologické údaje slovenských staníc od januára 2025 (asi 100 staníc, 37-tisíc riadkov za rok)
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

SELECT cron.unschedule('station-climate-import')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'station-climate-import');

SELECT cron.schedule(
  'station-climate-import',
  '*/10 2 * * *',
  $$
  select net.http_post(
    url := 'https://project--e046680f-efc3-4883-92fd-1b6478cc64bd.lovable.app/api/public/hooks/station-climate-import',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (SELECT key FROM public.cron_keys WHERE name = 'default')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
  $$
);

-- Prvých 8 mesiacov hneď, staršie doplní nočná úloha
select net.http_post(
  url := 'https://project--e046680f-efc3-4883-92fd-1b6478cc64bd.lovable.app/api/public/hooks/station-climate-import',
  headers := jsonb_build_object(
    'Content-Type', 'application/json',
    'x-cron-secret', (SELECT key FROM public.cron_keys WHERE name = 'default')
  ),
  body := '{}'::jsonb,
  timeout_milliseconds := 60000
);
