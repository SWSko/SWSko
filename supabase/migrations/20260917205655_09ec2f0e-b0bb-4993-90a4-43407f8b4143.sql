GRANT EXECUTE ON FUNCTION public.content_view_stats(timestamptz) TO authenticated;
GRANT EXECUTE ON FUNCTION public.increment_content_view(text, text) TO anon, authenticated;