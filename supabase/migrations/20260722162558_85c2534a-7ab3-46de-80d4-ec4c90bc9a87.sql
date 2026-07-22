CREATE EXTENSION IF NOT EXISTS pg_cron;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'reports-purge-45min') THEN
    PERFORM cron.unschedule('reports-purge-45min');
  END IF;
END$$;

SELECT cron.schedule(
  'reports-purge-45min',
  '*/5 * * * *',
  $$DELETE FROM public.reports WHERE created_at < now() - interval '45 minutes';$$
);