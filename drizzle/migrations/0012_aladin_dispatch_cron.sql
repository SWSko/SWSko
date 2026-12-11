-- lovable-cron-fallback-reviewed: GitHub plánované workflowy ALADIN vynecháva; hook spustí workflow len keď ČHMÚ má nový úplný beh
SELECT cron.unschedule('aladin-dispatch')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'aladin-dispatch');

SELECT cron.schedule(
  'aladin-dispatch',
  '*/10 * * * *',
  $$
  select net.http_post(
    url := 'https://project--e046680f-efc3-4883-92fd-1b6478cc64bd.lovable.app/api/public/hooks/aladin-dispatch',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (SELECT key FROM public.cron_keys WHERE name = 'default')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
  $$
);
