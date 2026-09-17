CREATE TABLE IF NOT EXISTS public.daily_visits (
  day date NOT NULL DEFAULT (now() AT TIME ZONE 'Europe/Bratislava')::date,
  visitor text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (day, visitor)
);

GRANT SELECT ON public.daily_visits TO authenticated;
GRANT ALL ON public.daily_visits TO service_role;

ALTER TABLE public.daily_visits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can read daily visits" ON public.daily_visits;
CREATE POLICY "Admins can read daily visits"
ON public.daily_visits
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'));

CREATE OR REPLACE FUNCTION public.track_daily_visit(_visitor text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF _visitor IS NULL OR length(_visitor) < 8 OR length(_visitor) > 64 THEN
    RETURN;
  END IF;
  INSERT INTO public.daily_visits (visitor) VALUES (_visitor)
  ON CONFLICT DO NOTHING;
END;
$$;

GRANT EXECUTE ON FUNCTION public.track_daily_visit(text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.daily_visit_stats(_days integer)
RETURNS TABLE(day date, visitors bigint)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT v.day, count(*)::bigint
  FROM public.daily_visits v
  WHERE (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'))
    AND v.day >= ((now() AT TIME ZONE 'Europe/Bratislava')::date - GREATEST(_days, 1))
  GROUP BY v.day
  ORDER BY v.day
$$;

GRANT EXECUTE ON FUNCTION public.daily_visit_stats(integer) TO authenticated;