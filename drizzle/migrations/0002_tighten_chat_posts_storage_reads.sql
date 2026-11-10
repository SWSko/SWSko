DROP POLICY IF EXISTS "Chat je verejne citatelny" ON public.chat_messages;
CREATE POLICY "Chat citaju prihlaseni" ON public.chat_messages FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
REVOKE SELECT ON public.chat_messages FROM anon;

DROP POLICY IF EXISTS "posts_read_authenticated" ON public.discussion_posts;
CREATE POLICY "posts_read_signed_in" ON public.discussion_posts FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "Anyone can read avatars" ON storage.objects;
CREATE POLICY "Users can read own avatar files" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (select auth.uid())::text);

DROP POLICY IF EXISTS "Public can read forecast images" ON storage.objects;
CREATE POLICY "Staff can read forecast image files" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'forecast-images' AND (public.has_role((select auth.uid()), 'admin'::app_role) OR public.has_role((select auth.uid()), 'moderator'::app_role)));