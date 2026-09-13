-- 1) Articles & encyclopedia: staff-only writes
DROP POLICY IF EXISTS "Authors and admins can insert articles" ON public.articles;
DROP POLICY IF EXISTS "Authors and admins can update articles" ON public.articles;
DROP POLICY IF EXISTS "Authors and admins can delete articles" ON public.articles;
CREATE POLICY "Staff can insert articles" ON public.articles FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'moderator'::public.app_role));
CREATE POLICY "Staff can update articles" ON public.articles FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'moderator'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'moderator'::public.app_role));
CREATE POLICY "Staff can delete articles" ON public.articles FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'moderator'::public.app_role));

DROP POLICY IF EXISTS "Authors and admins can insert encyclopedia entries" ON public.encyclopedia_entries;
DROP POLICY IF EXISTS "Authors and admins can update encyclopedia entries" ON public.encyclopedia_entries;
DROP POLICY IF EXISTS "Authors and admins can delete encyclopedia entries" ON public.encyclopedia_entries;
CREATE POLICY "Staff can insert encyclopedia entries" ON public.encyclopedia_entries FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'moderator'::public.app_role));
CREATE POLICY "Staff can update encyclopedia entries" ON public.encyclopedia_entries FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'moderator'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'moderator'::public.app_role));
CREATE POLICY "Staff can delete encyclopedia entries" ON public.encyclopedia_entries FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'moderator'::public.app_role));

-- 2) SECURITY DEFINER functions are no longer callable from the API
REVOKE ALL ON FUNCTION public.increment_content_view(text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.content_view_stats(timestamp with time zone) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.archive_deleted_report() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_content_view(text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.content_view_stats(timestamp with time zone) TO service_role;

-- 3) Chat: hide raw user_id, expose a safe public view
REVOKE SELECT ON public.chat_messages FROM anon;
REVOKE SELECT ON public.chat_messages FROM authenticated;
GRANT SELECT (id, author_name, body, created_at) ON public.chat_messages TO anon;
GRANT SELECT (id, author_name, body, created_at) ON public.chat_messages TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.chat_messages TO authenticated;
GRANT ALL ON public.chat_messages TO service_role;

CREATE OR REPLACE VIEW public.chat_messages_public AS
SELECT m.id, m.author_name, m.body, m.created_at, (m.user_id = auth.uid()) AS mine
FROM public.chat_messages m;
GRANT SELECT ON public.chat_messages_public TO anon;
GRANT SELECT ON public.chat_messages_public TO authenticated;
GRANT SELECT ON public.chat_messages_public TO service_role;

-- 4) Reports: hide the submitter's account id
REVOKE SELECT ON public.reports FROM anon;
REVOKE SELECT ON public.reports FROM authenticated;
GRANT SELECT (id, typ_javu, lokalita, okres, text_hlasenia, obrazok_url, author_name, lat, lon, upvotes, downvotes, created_at, updated_at, is_auto, country) ON public.reports TO anon;
GRANT SELECT (id, typ_javu, lokalita, okres, text_hlasenia, obrazok_url, author_name, lat, lon, upvotes, downvotes, created_at, updated_at, is_auto, country) ON public.reports TO authenticated;
GRANT ALL ON public.reports TO service_role;

-- 5) Legacy password hashes out of the API-exposed profiles table
CREATE TABLE IF NOT EXISTS public.legacy_credentials (
  user_id uuid PRIMARY KEY,
  password_hash text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
GRANT ALL ON public.legacy_credentials TO service_role;
ALTER TABLE public.legacy_credentials ENABLE ROW LEVEL SECURITY;

INSERT INTO public.legacy_credentials (user_id, password_hash)
SELECT id, legacy_password_hash FROM public.profiles
WHERE legacy_password_hash IS NOT NULL
ON CONFLICT (user_id) DO NOTHING;

ALTER TABLE public.profiles DROP COLUMN IF EXISTS legacy_password_hash;