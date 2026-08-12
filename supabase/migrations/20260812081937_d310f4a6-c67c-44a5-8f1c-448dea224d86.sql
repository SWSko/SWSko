CREATE TABLE public.content_views (
  content_type text NOT NULL,
  content_id text NOT NULL,
  views bigint NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (content_type, content_id)
);
GRANT SELECT ON public.content_views TO anon;
GRANT SELECT ON public.content_views TO authenticated;
GRANT ALL ON public.content_views TO service_role;
ALTER TABLE public.content_views ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Views are public" ON public.content_views FOR SELECT USING (true);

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
  RETURN v;
END;
$$;
GRANT EXECUTE ON FUNCTION public.increment_content_view(text, text) TO anon, authenticated, service_role;