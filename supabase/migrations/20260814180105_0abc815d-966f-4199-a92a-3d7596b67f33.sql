ALTER TABLE public.articles ADD COLUMN fb_post_id TEXT;

COMMENT ON COLUMN public.articles.fb_post_id IS 'Facebook post ID when the article was shared automatically.';