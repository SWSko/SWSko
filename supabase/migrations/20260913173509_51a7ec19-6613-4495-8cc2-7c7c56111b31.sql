CREATE OR REPLACE FUNCTION public.content_view_stats(_since timestamp with time zone)
 RETURNS TABLE(content_type text, content_id text, views bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT e.content_type, e.content_id, count(*)::bigint
  FROM public.content_view_events e
  WHERE (_since IS NULL OR e.viewed_at >= _since)
  GROUP BY e.content_type, e.content_id
$function$;
REVOKE ALL ON FUNCTION public.content_view_stats(timestamp with time zone) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.content_view_stats(timestamp with time zone) TO service_role;