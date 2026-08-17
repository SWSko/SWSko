select cron.schedule(
  'cron-history-cleanup',
  '40 3 * * *',
  $$delete from cron.job_run_details where end_time < now() - interval '7 days'$$
);
delete from cron.job_run_details where end_time < now() - interval '7 days';