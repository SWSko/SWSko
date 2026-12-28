-- Blesky sa držia 48 hodín (doteraz 3), rovnako ako merania staníc, aby sa dalo pripraviť video celej búrky.
SELECT cron.alter_job(
  jobid,
  command := $$DELETE FROM public.lightning_strikes WHERE struck_at < now() - interval '48 hours';$$
)
FROM cron.job
WHERE jobname = 'cleanup-lightning-strikes';
