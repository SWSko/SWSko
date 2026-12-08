CREATE TABLE public.lightning_daily (
  day date NOT NULL,
  okres text NOT NULL DEFAULT '',
  strikes integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (day, okres)
);
GRANT SELECT ON public.lightning_daily TO anon, authenticated;
GRANT ALL ON public.lightning_daily TO service_role;
ALTER TABLE public.lightning_daily ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read lightning daily totals" ON public.lightning_daily
  FOR SELECT TO anon, authenticated USING (true);

CREATE OR REPLACE FUNCTION public.bump_lightning_daily()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.lightning_daily (day, okres, strikes)
  SELECT (n.struck_at AT TIME ZONE 'Europe/Bratislava')::date, coalesce(n.okres, ''), count(*)::int
  FROM new_rows n
  GROUP BY 1, 2
  ON CONFLICT (day, okres) DO UPDATE
    SET strikes = public.lightning_daily.strikes + EXCLUDED.strikes, updated_at = now();
  RETURN NULL;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.bump_lightning_daily() FROM public, anon, authenticated;

CREATE TRIGGER lightning_daily_bump
AFTER INSERT ON public.lightning_strikes
REFERENCING NEW TABLE AS new_rows
FOR EACH STATEMENT EXECUTE FUNCTION public.bump_lightning_daily();

INSERT INTO public.lightning_daily (day, okres, strikes)
SELECT (struck_at AT TIME ZONE 'Europe/Bratislava')::date, coalesce(okres, ''), count(*)::int
FROM public.lightning_strikes GROUP BY 1, 2;

CREATE OR REPLACE FUNCTION public.admin_report_stats(_days integer)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH r AS (
    SELECT typ_javu, okres, country, is_auto, author_name, created_at
    FROM public.reports_archive
    WHERE created_at >= now() - make_interval(days => _days)
    UNION ALL
    SELECT typ_javu, okres, country, is_auto, author_name, created_at
    FROM public.reports
    WHERE created_at >= now() - make_interval(days => _days)
  ), l AS (
    SELECT *, (created_at AT TIME ZONE 'Europe/Bratislava') AS local_at FROM r
  )
  SELECT jsonb_build_object(
    'days', (SELECT coalesce(jsonb_agg(x ORDER BY x.day), '[]'::jsonb) FROM (
      SELECT local_at::date AS day,
             count(*) FILTER (WHERE NOT is_auto) AS manual,
             count(*) FILTER (WHERE is_auto) AS auto
      FROM l GROUP BY 1) x),
    'types', (SELECT coalesce(jsonb_agg(x), '[]'::jsonb) FROM (
      SELECT typ_javu AS typ,
             count(*) FILTER (WHERE NOT is_auto) AS manual,
             count(*) FILTER (WHERE is_auto) AS auto
      FROM l GROUP BY 1) x),
    'countries', (SELECT coalesce(jsonb_agg(x), '[]'::jsonb) FROM (
      SELECT country,
             count(*) FILTER (WHERE NOT is_auto) AS manual,
             count(*) FILTER (WHERE is_auto) AS auto
      FROM l GROUP BY 1) x),
    'okresy', (SELECT coalesce(jsonb_agg(x), '[]'::jsonb) FROM (
      SELECT okres, country,
             count(*) FILTER (WHERE NOT is_auto) AS manual,
             count(*) FILTER (WHERE is_auto) AS auto
      FROM l WHERE okres IS NOT NULL AND okres <> '' GROUP BY 1, 2) x),
    'hours', (SELECT coalesce(jsonb_agg(x ORDER BY x.hour), '[]'::jsonb) FROM (
      SELECT extract(hour FROM local_at)::int AS hour, count(*) AS manual
      FROM l WHERE NOT is_auto GROUP BY 1) x),
    'reporters', (SELECT count(DISTINCT lower(trim(author_name))) FROM l
                  WHERE NOT is_auto AND author_name IS NOT NULL AND trim(author_name) <> ''),
    'top_reporters', (SELECT coalesce(jsonb_agg(x), '[]'::jsonb) FROM (
      SELECT max(trim(author_name)) AS name, count(*) AS n
      FROM l WHERE NOT is_auto AND author_name IS NOT NULL AND trim(author_name) <> ''
      GROUP BY lower(trim(author_name)) ORDER BY count(*) DESC LIMIT 10) x)
  );
$$;
REVOKE EXECUTE ON FUNCTION public.admin_report_stats(integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_report_stats(integer) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_station_health()
RETURNS TABLE(country text, station_id text, station_name text, last_at timestamptz, n24 bigint, temp24 bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.country, c.station_id, max(c.station_name), max(c.measured_at),
         count(*) FILTER (WHERE c.measured_at >= now() - interval '24 hours'),
         count(c.temp) FILTER (WHERE c.measured_at >= now() - interval '24 hours')
  FROM (
    SELECT 'SK'::text AS country, station_id, station_name, measured_at, temp FROM public.station_history
    UNION ALL SELECT 'CZ', station_id, station_name, measured_at, temp FROM public.cz_station_history
    UNION ALL SELECT 'AT', station_id, station_name, measured_at, temp FROM public.at_station_history
    UNION ALL SELECT 'PL', station_id, station_name, measured_at, temp FROM public.pl_station_history
    UNION ALL SELECT 'HU', station_id, station_name, measured_at, temp FROM public.hu_station_history
  ) c
  GROUP BY c.country, c.station_id;
$$;
REVOKE EXECUTE ON FUNCTION public.admin_station_health() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_station_health() TO service_role;