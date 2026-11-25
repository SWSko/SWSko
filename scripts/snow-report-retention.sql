-- Applied through the database query tool. Keep the existing schedule.
SELECT cron.alter_job(
  (SELECT jobid FROM cron.job WHERE jobname = 'reports-purge-45min'),
  command := $$DELETE FROM public.reports WHERE (typ_javu = 'Snehová pokrývka' AND created_at <= now() - interval '24 hours') OR (typ_javu IS DISTINCT FROM 'Snehová pokrývka' AND created_at < now() - interval '45 minutes');$$
);