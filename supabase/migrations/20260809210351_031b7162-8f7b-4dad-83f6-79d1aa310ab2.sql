DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'poll-station-history') THEN
    PERFORM cron.unschedule('poll-station-history');
  END IF;
END $$;

SELECT cron.schedule(
  'poll-station-history',
  '*/10 * * * *',
  $$
  select net.http_post(
    url:='https://project--e046680f-efc3-4883-92fd-1b6478cc64bd.lovable.app/api/public/hooks/station-history-poll',
    headers:='{"Content-Type": "application/json"}'::jsonb,
    body:='{}'::jsonb,
    timeout_milliseconds:=30000
  );
  $$
);