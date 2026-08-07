DROP VIEW IF EXISTS public.discussion_posts_public;
REVOKE SELECT (id, topic_id, content, created_at, updated_at, parent_id) ON public.discussion_posts FROM anon;
REVOKE SELECT ON public.discussion_posts FROM anon;