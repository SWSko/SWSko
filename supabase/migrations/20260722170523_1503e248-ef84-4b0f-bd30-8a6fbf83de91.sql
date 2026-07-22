
CREATE TABLE public.discussion_topics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.discussion_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_id UUID NOT NULL REFERENCES public.discussion_topics(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content TEXT NOT NULL CHECK (char_length(content) BETWEEN 1 AND 5000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_discussion_posts_topic ON public.discussion_posts(topic_id, created_at DESC);

GRANT SELECT ON public.discussion_topics TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.discussion_topics TO authenticated;
GRANT ALL ON public.discussion_topics TO service_role;

GRANT SELECT ON public.discussion_posts TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.discussion_posts TO authenticated;
GRANT ALL ON public.discussion_posts TO service_role;

ALTER TABLE public.discussion_topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discussion_posts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "topics_read_all" ON public.discussion_topics FOR SELECT USING (true);
CREATE POLICY "topics_insert_auth" ON public.discussion_topics FOR INSERT TO authenticated WITH CHECK (auth.uid() = created_by);
CREATE POLICY "topics_update_owner_or_admin" ON public.discussion_topics FOR UPDATE TO authenticated USING (auth.uid() = created_by OR public.has_role(auth.uid(),'admin')) WITH CHECK (auth.uid() = created_by OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "topics_delete_admin" ON public.discussion_topics FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'admin'));

CREATE POLICY "posts_read_all" ON public.discussion_posts FOR SELECT USING (true);
CREATE POLICY "posts_insert_auth" ON public.discussion_posts FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "posts_update_owner" ON public.discussion_posts FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "posts_delete_owner_or_admin" ON public.discussion_posts FOR DELETE TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(),'admin'));

CREATE TRIGGER trg_topics_updated BEFORE UPDATE ON public.discussion_topics FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_posts_updated BEFORE UPDATE ON public.discussion_posts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO public.discussion_topics (title, slug, description) VALUES
  ('Všeobecná diskusia', 'vseobecna-diskusia', 'Voľná debata o počasí a komunite.'),
  ('Búrky a extrémne javy', 'burky-extremne-javy', 'Pozorovania búrok, tornád, krupobitia.'),
  ('Predpovede a modely', 'predpovede-modely', 'Diskusia o modeloch, GFS, ICON, ECMWF.'),
  ('Otázky a odpovede', 'otazky-odpovede', 'Pýtajte sa komunity.');
