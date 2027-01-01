-- Príbehy počasia: priebeh udalosti (vietor, búrky, zrážky, teploty) pripravený v administrácii.
-- Len pridáva novú tabuľku, nič nemaže. Bez osobných údajov.
CREATE TABLE IF NOT EXISTS public.weather_stories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  kind text NOT NULL CHECK (kind IN ('wind', 'storm', 'rain', 'temp')),
  title text NOT NULL,
  lead text NOT NULL DEFAULT '',
  from_at timestamptz NOT NULL,
  to_at timestamptz NOT NULL,
  image_url text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  data jsonb NOT NULL,
  author_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_weather_stories_published
  ON public.weather_stories (from_at DESC) WHERE status = 'published';

ALTER TABLE public.weather_stories ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.weather_stories FROM anon, authenticated;
-- autora návštevník nevidí
GRANT SELECT (id, slug, kind, title, lead, from_at, to_at, image_url, status, data, created_at, updated_at)
  ON public.weather_stories TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.weather_stories TO authenticated;
GRANT ALL ON public.weather_stories TO service_role;

DROP POLICY IF EXISTS "Published stories are public" ON public.weather_stories;
CREATE POLICY "Published stories are public" ON public.weather_stories
  FOR SELECT TO anon, authenticated USING (status = 'published');
DROP POLICY IF EXISTS "Staff manage stories" ON public.weather_stories;
CREATE POLICY "Staff manage stories" ON public.weather_stories
  FOR ALL TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
      OR public.has_role((SELECT auth.uid()), 'moderator'::public.app_role))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
      OR public.has_role((SELECT auth.uid()), 'moderator'::public.app_role));
