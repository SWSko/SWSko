ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS auto_key text;

-- remove existing duplicate auto reports (keep oldest per okres + 30min bucket)
DELETE FROM public.reports r
USING public.reports keep
WHERE r.is_auto = true AND keep.is_auto = true
  AND r.okres IS NOT DISTINCT FROM keep.okres
  AND date_trunc('hour', r.created_at) + (floor(extract(minute from r.created_at)/30) * interval '30 min')
      = date_trunc('hour', keep.created_at) + (floor(extract(minute from keep.created_at)/30) * interval '30 min')
  AND (r.created_at, r.id) > (keep.created_at, keep.id);

UPDATE public.reports
SET auto_key = okres || ':' || to_char(date_trunc('hour', created_at) + (floor(extract(minute from created_at)/30) * interval '30 min'), 'YYYYMMDDHH24MI')
WHERE is_auto = true AND auto_key IS NULL AND okres IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS reports_auto_key_uidx ON public.reports (auto_key) WHERE auto_key IS NOT NULL;

-- remove duplicate flash news with identical message
DELETE FROM public.flash_news f
USING public.flash_news keep
WHERE f.message = keep.message
  AND f.author_name = 'Automat (Blitzortung)'
  AND keep.author_name = 'Automat (Blitzortung)'
  AND f.created_at > keep.created_at;