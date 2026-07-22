ALTER TABLE public.discussion_posts ADD COLUMN parent_id uuid REFERENCES public.discussion_posts(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_discussion_posts_parent ON public.discussion_posts(parent_id);
CREATE INDEX IF NOT EXISTS idx_discussion_posts_topic ON public.discussion_posts(topic_id);