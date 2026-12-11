-- Push „blíži sa dážď“ (nowcast-poll) zrušený: zmazať jeho plánovanie, nech nevolá neexistujúci hook
SELECT cron.unschedule(jobid) FROM cron.job WHERE command LIKE '%hooks/nowcast-poll%';
