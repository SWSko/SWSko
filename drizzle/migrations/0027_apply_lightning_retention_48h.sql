-- lovable-cron-fallback-reviewed: mazanie starých bleskov je čisto časové, stačí raz za hodinu (24 behov denne)
-- Blesky sa držia 48 hodín (doteraz 3), rovnako ako merania staníc, aby sa dalo pripraviť video celej búrky.
-- Úloha sa nahrádza bez čítania cron.job, ktoré nástroj na migrácie nepovoľuje.
SELECT cron.unschedule('cleanup-lightning-strikes');
SELECT cron.schedule(
  'cleanup-lightning-strikes',
  '13 * * * *',
  $$DELETE FROM public.lightning_strikes WHERE struck_at < now() - interval '48 hours';$$
);
