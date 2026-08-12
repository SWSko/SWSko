REVOKE EXECUTE ON FUNCTION public.archive_deleted_report() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.increment_content_view(text, text) FROM public;
GRANT EXECUTE ON FUNCTION public.increment_content_view(text, text) TO anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.content_view_stats(timestamptz) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.content_view_stats(timestamptz) TO authenticated;