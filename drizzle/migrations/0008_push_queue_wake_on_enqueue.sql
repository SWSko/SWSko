-- lovable-cron-fallback-reviewed: queue drain is woken on enqueue and unschedules itself once the queue is empty; the minute tick exists only while rows are pending
CREATE OR REPLACE FUNCTION public.push_queue_tick()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  pending integer;
BEGIN
  DELETE FROM public.push_queue WHERE expires_at < now() OR attempts >= 3;
  SELECT count(*) INTO pending FROM public.push_queue;

  IF pending = 0 THEN
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'drain-push-queue') THEN
      PERFORM cron.unschedule('drain-push-queue');
    END IF;
    RETURN;
  END IF;

  PERFORM net.http_post(
    url := 'https://project--e046680f-efc3-4883-92fd-1b6478cc64bd.lovable.app/api/public/hooks/push-queue',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (SELECT key FROM public.cron_keys WHERE name = 'default')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  )
  FROM generate_series(1, LEAST(15, CEIL(pending / 40.0))::integer);
END;
$$;

CREATE OR REPLACE FUNCTION public.push_queue_wake()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  BEGIN
    IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'drain-push-queue') THEN
      PERFORM cron.schedule('drain-push-queue', '* * * * *', 'select public.push_queue_tick()');
    END IF;
    PERFORM public.push_queue_tick();
  EXCEPTION WHEN OTHERS THEN
    -- zápis do fronty nesmie zlyhať kvôli budeniu
    RAISE WARNING 'push_queue_wake: %', SQLERRM;
  END;
  RETURN NULL;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.push_queue_tick() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.push_queue_wake() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.push_queue_tick() TO service_role;

CREATE TRIGGER push_queue_wake
  AFTER INSERT ON public.push_queue
  FOR EACH STATEMENT EXECUTE FUNCTION public.push_queue_wake();