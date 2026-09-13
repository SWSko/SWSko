ALTER TABLE public.flash_news ADD COLUMN IF NOT EXISTS link text;

INSERT INTO public.flash_news (message, severity, is_active, expires_at, link)
SELECT a.title, 'info', true, now() + interval '6 hours', '/aktuality/' || a.slug
FROM public.articles a
WHERE a.status = 'published'
  AND NOT EXISTS (
    SELECT 1 FROM public.flash_news f
    WHERE f.link = '/aktuality/' || a.slug
      AND f.is_active
      AND (f.expires_at IS NULL OR f.expires_at > now())
  )
ORDER BY a.published_at DESC NULLS LAST
LIMIT 1;