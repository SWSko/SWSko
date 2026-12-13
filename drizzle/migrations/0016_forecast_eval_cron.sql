-- lovable-cron-fallback-reviewed: vyhodnotenie predpovedí – uloženie o 23:05 miestneho času, porovnanie so stanicami po polnoci
-- 23:05 miestneho času (zimný 22:05 UTC, letný 21:05 UTC); mimo 23. hodiny úloha nič nerobí
SELECT cron.unschedule('forecast-eval-snapshot')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'forecast-eval-snapshot');

SELECT cron.schedule(
  'forecast-eval-snapshot',
  '5 21,22 * * *',
  $$
  select net.http_post(
    url := 'https://project--e046680f-efc3-4883-92fd-1b6478cc64bd.lovable.app/api/public/hooks/forecast-eval',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (SELECT key FROM public.cron_keys WHERE name = 'default')
    ),
    body := '{"task":"snapshot"}'::jsonb,
    timeout_milliseconds := 60000
  );
  $$
);

-- po polnoci 5× (do 5:20 miestneho času): skutočné hodnoty, doplnenie chýbajúcich predpovedí za 7 dní, mazanie archívu behov starších ako 3 dni
SELECT cron.unschedule('forecast-eval-evaluate')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'forecast-eval-evaluate');

SELECT cron.schedule(
  'forecast-eval-evaluate',
  '20 23,0,1,2,3 * * *',
  $$
  select net.http_post(
    url := 'https://project--e046680f-efc3-4883-92fd-1b6478cc64bd.lovable.app/api/public/hooks/forecast-eval',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (SELECT key FROM public.cron_keys WHERE name = 'default')
    ),
    body := '{"task":"evaluate"}'::jsonb,
    timeout_milliseconds := 60000
  );
  $$
);
