select cron.schedule(
  'temp-extremes-backfill',
  '*/15 * * * *',
  $$select net.http_post(
    url := 'https://testsws.lovable.app/api/public/hooks/temp-extremes-backfill',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb
  );$$
);