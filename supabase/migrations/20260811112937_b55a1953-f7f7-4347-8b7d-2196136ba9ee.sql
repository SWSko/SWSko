DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'poll-precip') THEN
    PERFORM cron.unschedule('poll-precip');
  END IF;
END $$;

SELECT cron.schedule(
  'poll-precip',
  '*/10 * * * *',
  $$
  select net.http_post(
    url:='https://project--e046680f-efc3-4883-92fd-1b6478cc64bd.lovable.app/api/public/hooks/precip-poll',
    headers:='{"Content-Type": "application/json"}'::jsonb,
    body:='{}'::jsonb,
    timeout_milliseconds:=30000
  );
  $$
);