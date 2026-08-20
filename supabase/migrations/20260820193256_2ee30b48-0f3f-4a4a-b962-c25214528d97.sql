DO $$
DECLARE
  j RECORD;
  new_cmd TEXT;
BEGIN
  FOR j IN SELECT jobid, jobname, schedule, command FROM cron.job WHERE command LIKE '%api/public/hooks/hourly-facebook%' LOOP
    new_cmd := regexp_replace(
      j.command,
      'headers\s*:=\s*''[^'']*''::jsonb',
      'headers:=jsonb_build_object(''Content-Type'',''application/json'',''x-cron-secret'',(select key from public.cron_keys where name=''default''))',
      'g'
    );
    PERFORM cron.schedule(j.jobname, j.schedule, new_cmd);
  END LOOP;
END $$;
