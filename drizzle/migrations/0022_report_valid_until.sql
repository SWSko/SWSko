-- Predĺženie platnosti hlásení (hmla, poľadovica): potvrdenie používateľom alebo meraním stanice.
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS valid_until timestamptz;
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS confirm_count integer NOT NULL DEFAULT 0;
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS confirm_note text;
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS confirmed_at timestamptz;

-- Hlásenie sa maže až po skončení platnosti: 45 min od vytvorenia, alebo neskôr, ak bolo predĺžené.
-- Snehová pokrývka má vlastné okno 24 hodín (stránka /snehova-pokryvka).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'reports-purge-45min') THEN
    PERFORM cron.unschedule('reports-purge-45min');
  END IF;
END$$;

SELECT cron.schedule(
  'reports-purge-45min',
  '*/5 * * * *',
  $$DELETE FROM public.reports
    WHERE created_at < now() - interval '45 minutes'
      AND (valid_until IS NULL OR valid_until < now())
      AND (typ_javu <> 'Snehová pokrývka' OR created_at < now() - interval '24 hours');$$
);
