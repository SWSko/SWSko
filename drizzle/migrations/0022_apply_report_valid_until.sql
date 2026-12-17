-- lovable-cron-fallback-reviewed: Expiry deletion is genuinely time-based; retain the existing user-requested five-minute cleanup window (288 runs/day), explained with Cloud cost trade-off.
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS valid_until timestamptz;
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS confirm_count integer NOT NULL DEFAULT 0;
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS confirm_note text;
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS confirmed_at timestamptz;

-- Existenciu úlohy reports-purge-45min overil nástroj list_http_schedules pred aplikovaním.
SELECT cron.unschedule('reports-purge-45min');
SELECT cron.schedule(
  'reports-purge-45min',
  '*/5 * * * *',
  $$DELETE FROM public.reports
    WHERE created_at < now() - interval '45 minutes'
      AND (valid_until IS NULL OR valid_until < now())
      AND (typ_javu <> 'Snehová pokrývka' OR created_at < now() - interval '24 hours');$$
);