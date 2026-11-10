DROP POLICY IF EXISTS "Chat citaju prihlaseni" ON public.chat_messages;
CREATE POLICY "Autor alebo staff cita spravy" ON public.chat_messages FOR SELECT TO authenticated
USING ((select auth.uid()) = user_id OR public.has_role((select auth.uid()), 'admin'::app_role) OR public.has_role((select auth.uid()), 'moderator'::app_role));

DROP POLICY IF EXISTS "posts_read_signed_in" ON public.discussion_posts;
CREATE POLICY "posts_read_owner_or_admin" ON public.discussion_posts FOR SELECT TO authenticated
USING ((select auth.uid()) = user_id OR public.has_role((select auth.uid()), 'admin'::app_role));

CREATE OR REPLACE FUNCTION public.list_chat_messages(_since timestamptz)
RETURNS TABLE(id uuid, author_name text, body text, created_at timestamptz, is_mine boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT m.id, m.author_name, m.body, m.created_at, (m.user_id = auth.uid())
  FROM public.chat_messages m
  WHERE m.created_at >= GREATEST(_since, now() - interval '24 hours')
  ORDER BY m.created_at ASC
  LIMIT 300
$$;
REVOKE ALL ON FUNCTION public.list_chat_messages(timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_chat_messages(timestamptz) TO anon, authenticated;