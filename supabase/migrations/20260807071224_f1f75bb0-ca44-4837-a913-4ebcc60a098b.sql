-- 1. PROFILES: hide legacy_password_hash / legacy_data via column-level grants
REVOKE SELECT ON public.profiles FROM anon;
REVOKE SELECT ON public.profiles FROM authenticated;
GRANT SELECT (id, username, display_name, avatar_url, bio, created_at, updated_at) ON public.profiles TO anon;
GRANT SELECT (id, username, display_name, avatar_url, bio, created_at, updated_at) ON public.profiles TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

DROP POLICY IF EXISTS "Authenticated can read public profile fields" ON public.profiles;
CREATE POLICY "Authenticated can read public profile fields"
ON public.profiles FOR SELECT TO authenticated USING (true);

-- 2. DISCUSSION POSTS: no user_id for anonymous visitors
REVOKE SELECT ON public.discussion_posts FROM anon;
GRANT SELECT (id, topic_id, content, created_at, updated_at, parent_id) ON public.discussion_posts TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.discussion_posts TO authenticated;
GRANT ALL ON public.discussion_posts TO service_role;

CREATE OR REPLACE VIEW public.discussion_posts_public AS
SELECT
  p.id,
  p.topic_id,
  p.content,
  p.created_at,
  p.parent_id,
  COALESCE(NULLIF(btrim(pr.display_name), ''), NULLIF(btrim(pr.username), ''), 'Používateľ') AS author_name
FROM public.discussion_posts p
LEFT JOIN public.profiles pr ON pr.id = p.user_id;

GRANT SELECT ON public.discussion_posts_public TO anon;
GRANT SELECT ON public.discussion_posts_public TO authenticated;
GRANT SELECT ON public.discussion_posts_public TO service_role;

-- 3. REPORTS: no direct anonymous dumping of author_name / coordinates
DROP POLICY IF EXISTS "Verejnost moze citat hlásenia" ON public.reports;
REVOKE SELECT ON public.reports FROM anon;
GRANT ALL ON public.reports TO service_role;

-- 4. NOTIFICATIONS: served through the server only
DROP POLICY IF EXISTS "Notifications are publicly readable" ON public.notifications;
REVOKE SELECT ON public.notifications FROM anon;
GRANT ALL ON public.notifications TO service_role;