select cron.schedule('daily-summary-article', '10 21 * * *', $$
  select net.http_post(
    url:='https://swsko.sk/api/public/hooks/daily-summary',
    headers:='{"Content-Type": "application/json"}'::jsonb,
    body:='{}'::jsonb,
    timeout_milliseconds:=30000
  );
$$);