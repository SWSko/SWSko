CREATE TABLE public.content_view_events (
  id bigserial PRIMARY KEY,
  content_type text NOT NULL,
  content_id text NOT NULL,
  viewed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX content_view_events_viewed_at_idx ON public.content_view_events (viewed_at DESC);
CREATE INDEX content_view_events_content_idx ON public.content_view_events (content_type, content_id);
GRANT ALL ON public.content_view_events TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.content_view_events_id_seq TO service_role;
ALTER TABLE public.content_view_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can read view events" ON public.content_view_events
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.increment_content_view(_type text, _id text)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v bigint;
BEGIN
  IF _type NOT IN ('article','encyclopedia','forecast','page') THEN
    RAISE EXCEPTION 'invalid content type';
  END IF;
  INSERT INTO public.content_views (content_type, content_id, views, updated_at)
  VALUES (_type, _id, 1, now())
  ON CONFLICT (content_type, content_id)
  DO UPDATE SET views = public.content_views.views + 1, updated_at = now()
  RETURNING views INTO v;
  INSERT INTO public.content_view_events (content_type, content_id) VALUES (_type, _id);
  RETURN v;
END;
$$;
GRANT EXECUTE ON FUNCTION public.increment_content_view(text, text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.content_view_stats(_since timestamptz)
RETURNS TABLE (content_type text, content_id text, views bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT e.content_type, e.content_id, count(*)::bigint
  FROM public.content_view_events e
  WHERE (_since IS NULL OR e.viewed_at >= _since)
    AND public.has_role(auth.uid(), 'admin')
  GROUP BY e.content_type, e.content_id
$$;
REVOKE EXECUTE ON FUNCTION public.content_view_stats(timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.content_view_stats(timestamptz) TO authenticated, service_role;