-- PROFILES: remove anonymous full-table read
DROP POLICY IF EXISTS "Profiles are publicly readable" ON public.profiles;
REVOKE SELECT ON public.profiles FROM anon;

-- Column-level: authenticated may not read sensitive legacy columns
REVOKE SELECT ON public.profiles FROM authenticated;
GRANT SELECT (id, username, display_name, avatar_url, bio, created_at, updated_at, old_id,
  favorite_places, favorite_stations, home_okres,
  notif_flash, notif_forecast, notif_article, notif_storm, notif_report, notif_storm_all)
  ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

-- DISCUSSION POSTS: no anonymous direct reads, no author account IDs
DROP POLICY IF EXISTS posts_read_all ON public.discussion_posts;
CREATE POLICY posts_read_authenticated ON public.discussion_posts
  FOR SELECT TO authenticated USING (true);
REVOKE SELECT ON public.discussion_posts FROM anon;
REVOKE SELECT ON public.discussion_posts FROM authenticated;
GRANT SELECT (id, topic_id, content, created_at, updated_at, parent_id)
  ON public.discussion_posts TO authenticated;
GRANT ALL ON public.discussion_posts TO service_role;

-- DISCUSSION TOPICS: hide creator account IDs from clients
REVOKE SELECT ON public.discussion_topics FROM anon;
REVOKE SELECT ON public.discussion_topics FROM authenticated;
GRANT SELECT (id, title, slug, description, created_at, updated_at)
  ON public.discussion_topics TO anon, authenticated;
GRANT ALL ON public.discussion_topics TO service_role;