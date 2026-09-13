DROP VIEW IF EXISTS public.chat_messages_public;
GRANT SELECT (user_id) ON public.chat_messages TO authenticated;