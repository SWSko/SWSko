-- lovable-cron-fallback-reviewed: 48 runs/day each; rozloženie štyroch zrážkových úloh do rôznych minút, aby sa neprekrývali
select cron.alter_job(55, schedule => '2,32 * * * *');
select cron.alter_job(56, schedule => '8,38 * * * *');
select cron.alter_job(60, schedule => '14,44 * * * *');
select cron.alter_job(61, schedule => '20,50 * * * *');