-- lovable-cron-fallback-reviewed: denný záznam staníc sa počíta z meraní, ktoré pribúdajú každých 10 minút (144 behov denne, len SQL v databáze, žiadne HTTP volania)
-- Pozor na poradie: najprv zverejniť web (Publish), až potom spustiť túto migráciu.
-- Hlásenia potom zapisuje už len server, priamy zápis z prehliadača sa tu vypína.

-- 1) Články a encyklopédiu zakladá, upravuje a maže len admin alebo moderátor
DO $$
DECLARE
  p record;
  t text;
BEGIN
  FOR p IN
    SELECT policyname, tablename FROM pg_policies
    WHERE schemaname = 'public' AND tablename IN ('articles', 'encyclopedia_entries')
      AND cmd IN ('INSERT', 'UPDATE', 'DELETE', 'ALL')
  LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', p.policyname, p.tablename);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['articles', 'encyclopedia_entries'] LOOP
    EXECUTE format(
      'CREATE POLICY "Staff manage content" ON public.%I FOR ALL TO authenticated
         USING (public.has_role((SELECT auth.uid()), ''admin''::public.app_role)
             OR public.has_role((SELECT auth.uid()), ''moderator''::public.app_role))
         WITH CHECK (public.has_role((SELECT auth.uid()), ''admin''::public.app_role)
             OR public.has_role((SELECT auth.uid()), ''moderator''::public.app_role))', t);
  END LOOP;
END $$;

-- 2) Hlásenia vkladá a mení len server (kontrola obsahu, mena a počtu); mazať vlastné ostáva
REVOKE INSERT, UPDATE ON public.reports FROM anon, authenticated;

-- 3) Archív hlásení (mená, presná poloha) nie je verejný
DROP POLICY IF EXISTS "Archive is publicly readable" ON public.reports_archive;
REVOKE ALL ON public.reports_archive FROM anon, authenticated;

-- 4) Z nastavení webu je verejný len zdroj radaru, zvyšok vidí admin a moderátor
DROP POLICY IF EXISTS "site_settings_read_all" ON public.site_settings;
DROP POLICY IF EXISTS "site_settings_read_public" ON public.site_settings;
DROP POLICY IF EXISTS "site_settings_read_staff" ON public.site_settings;
CREATE POLICY "site_settings_read_public" ON public.site_settings
  FOR SELECT TO anon, authenticated USING (key = 'radar_source');
CREATE POLICY "site_settings_read_staff" ON public.site_settings
  FOR SELECT TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
      OR public.has_role((SELECT auth.uid()), 'moderator'::public.app_role));

-- 5) Počítadlo na obmedzenie hromadného posielania (kľúč je odtlačok, nie adresa)
CREATE TABLE IF NOT EXISTS public.rate_limits (
  key text PRIMARY KEY,
  window_start timestamptz NOT NULL DEFAULT now(),
  hits integer NOT NULL DEFAULT 1
);
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.rate_limits FROM anon, authenticated;
GRANT ALL ON public.rate_limits TO service_role;

CREATE OR REPLACE FUNCTION public.take_rate_limit(_key text, _max integer, _seconds integer)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  n integer;
BEGIN
  INSERT INTO public.rate_limits AS r (key) VALUES (_key)
  ON CONFLICT (key) DO UPDATE SET
    hits = CASE WHEN r.window_start < now() - make_interval(secs => _seconds) THEN 1 ELSE r.hits + 1 END,
    window_start = CASE WHEN r.window_start < now() - make_interval(secs => _seconds) THEN now() ELSE r.window_start END
  RETURNING hits INTO n;
  RETURN n <= _max;
END;
$$;
REVOKE ALL ON FUNCTION public.take_rate_limit(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.take_rate_limit(text, integer, integer) TO service_role;

-- 6) Trvalý denný záznam staníc: teplota, náraz vetra a zrážky za kalendárny deň
CREATE TABLE IF NOT EXISTS public.station_daily_log (
  country text NOT NULL DEFAULT 'SK',
  station_id text NOT NULL,
  day date NOT NULL,
  station_name text NOT NULL,
  min_temp numeric,
  min_temp_at timestamptz,
  max_temp numeric,
  max_temp_at timestamptz,
  max_gust numeric,
  max_gust_at timestamptz,
  rain numeric,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (country, station_id, day)
);
CREATE INDEX IF NOT EXISTS idx_station_daily_log_day ON public.station_daily_log (day DESC, country);
ALTER TABLE public.station_daily_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.station_daily_log FROM anon, authenticated;
GRANT SELECT ON public.station_daily_log TO anon, authenticated;
GRANT ALL ON public.station_daily_log TO service_role;
DROP POLICY IF EXISTS "Station daily log is public" ON public.station_daily_log;
CREATE POLICY "Station daily log is public" ON public.station_daily_log
  FOR SELECT TO anon, authenticated USING (true);

-- Prepočíta dnešok a včerajšok. Včerajšok len dovtedy, kým je v 48-hodinovej histórii celý.
CREATE OR REPLACE FUNCTION public.refresh_station_daily_log()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  n integer;
BEGIN
  WITH src AS (
    SELECT 'SK'::text AS country, station_id, station_name, measured_at, temp, gust, rain FROM public.station_history
    UNION ALL SELECT 'CZ', station_id, station_name, measured_at, temp, gust, rain FROM public.cz_station_history
    UNION ALL SELECT 'AT', station_id, station_name, measured_at, temp, gust, rain FROM public.at_station_history
    UNION ALL SELECT 'PL', station_id, station_name, measured_at, temp, gust, rain FROM public.pl_station_history
    UNION ALL SELECT 'HU', station_id, station_name, measured_at, temp, gust, rain FROM public.hu_station_history
    UNION ALL SELECT 'SK', 'shmu-' || station_id, station_name, measured_at, NULL, gust, NULL FROM public.wind_gusts
  ), parts AS (
    SELECT country, station_id, station_name, measured_at,
           (measured_at AT TIME ZONE 'Europe/Bratislava')::date AS day,
           CASE WHEN temp BETWEEN -45 AND 50 THEN temp END AS temp,
           CASE WHEN gust BETWEEN 0 AND 90 THEN gust END AS gust,
           NULL::numeric AS rain
    FROM src
    UNION ALL
    -- úhrn patrí intervalu, ktorý sa v čase merania skončil (00:00 je ešte predošlý deň)
    SELECT country, station_id, station_name, measured_at,
           ((measured_at - interval '1 second') AT TIME ZONE 'Europe/Bratislava')::date,
           NULL, NULL, rain
    FROM src WHERE rain IS NOT NULL AND rain >= 0
  )
  INSERT INTO public.station_daily_log AS l
    (country, station_id, day, station_name, min_temp, min_temp_at, max_temp, max_temp_at,
     max_gust, max_gust_at, rain, updated_at)
  SELECT country, station_id, day, max(station_name),
         min(temp), (array_agg(measured_at ORDER BY temp, measured_at) FILTER (WHERE temp IS NOT NULL))[1],
         max(temp), (array_agg(measured_at ORDER BY temp DESC, measured_at) FILTER (WHERE temp IS NOT NULL))[1],
         max(gust), (array_agg(measured_at ORDER BY gust DESC, measured_at) FILTER (WHERE gust IS NOT NULL))[1],
         round(sum(rain)::numeric, 1), now()
  FROM parts
  WHERE (day::timestamp AT TIME ZONE 'Europe/Bratislava') > now() - interval '47 hours'
  GROUP BY country, station_id, day
  ON CONFLICT (country, station_id, day) DO UPDATE SET
    station_name = EXCLUDED.station_name,
    min_temp = EXCLUDED.min_temp, min_temp_at = EXCLUDED.min_temp_at,
    max_temp = EXCLUDED.max_temp, max_temp_at = EXCLUDED.max_temp_at,
    -- nárazy z wind_gusts sa držia len 6 hodín, najsilnejší z dňa preto nikdy neznižujeme
    max_gust = GREATEST(l.max_gust, EXCLUDED.max_gust),
    max_gust_at = CASE WHEN l.max_gust >= EXCLUDED.max_gust OR EXCLUDED.max_gust IS NULL
                       THEN l.max_gust_at ELSE EXCLUDED.max_gust_at END,
    rain = EXCLUDED.rain,
    updated_at = now();
  GET DIAGNOSTICS n = ROW_COUNT;

  DELETE FROM public.station_daily_log WHERE country <> 'SK' AND day < current_date - 31;
  DELETE FROM public.rate_limits WHERE window_start < now() - interval '1 day';
  RETURN n;
END;
$$;
REVOKE ALL ON FUNCTION public.refresh_station_daily_log() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_station_daily_log() TO service_role;

-- Doterajšie rekordy nárazov a zrážok sa prenesú do denného záznamu, aby sa nestratili.
INSERT INTO public.station_daily_log (country, station_id, day, station_name, rain)
SELECT 'SK', station_id, max_rain_date, station_name, max_rain_day
FROM public.station_records WHERE max_rain_day IS NOT NULL AND max_rain_date IS NOT NULL
ON CONFLICT DO NOTHING;
INSERT INTO public.station_daily_log AS l (country, station_id, day, station_name, max_gust, max_gust_at)
SELECT 'SK', station_id, (max_gust_at AT TIME ZONE 'Europe/Bratislava')::date, station_name, max_gust, max_gust_at
FROM public.station_records WHERE max_gust IS NOT NULL AND max_gust_at IS NOT NULL
ON CONFLICT (country, station_id, day) DO UPDATE
  SET max_gust = EXCLUDED.max_gust, max_gust_at = EXCLUDED.max_gust_at;

-- 7) Rekordy staníc sa počítajú v databáze z trvalých denných údajov
CREATE OR REPLACE FUNCTION public.rebuild_station_records()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  n integer;
BEGIN
  WITH active AS (
    -- staniciam, ktoré sa v denných extrémoch prestali viesť, by ostali len letné teploty
    SELECT station_id FROM public.station_daily_extremes
    GROUP BY station_id HAVING max(day) >= current_date - 30
  ), temps AS (
    SELECT 'shmu-' || e.station_id AS sid, e.station_name, e.day,
           e.max_temp, e.max_time::timestamptz AS max_at, e.min_temp, e.min_time::timestamptz AS min_at
    FROM public.station_daily_extremes e JOIN active USING (station_id)
    UNION ALL
    SELECT station_id, station_name, day, max_temp, max_temp_at, min_temp, min_temp_at
    FROM public.station_daily_log
    WHERE country = 'SK' AND (max_temp IS NOT NULL OR min_temp IS NOT NULL)
  ), t AS (
    SELECT sid, max(station_name) AS station_name, min(day) AS since_day,
           max(max_temp) AS max_temp,
           (array_agg(max_at ORDER BY max_temp DESC, day) FILTER (WHERE max_temp IS NOT NULL))[1] AS max_temp_at,
           min(min_temp) AS min_temp,
           (array_agg(min_at ORDER BY min_temp, day) FILTER (WHERE min_temp IS NOT NULL))[1] AS min_temp_at
    FROM temps GROUP BY sid
  ), w AS (
    SELECT station_id AS sid, max(station_name) AS station_name, min(day) AS since_day,
           max(max_gust) AS max_gust,
           (array_agg(max_gust_at ORDER BY max_gust DESC, day) FILTER (WHERE max_gust IS NOT NULL))[1] AS max_gust_at,
           NULLIF(max(rain), 0) AS max_rain_day,
           (array_agg(day ORDER BY rain DESC, day) FILTER (WHERE rain > 0))[1] AS max_rain_date
    FROM public.station_daily_log WHERE country = 'SK' GROUP BY station_id
  )
  INSERT INTO public.station_records
    (station_id, station_name, max_temp, max_temp_at, min_temp, min_temp_at, max_gust, max_gust_at,
     max_rain_day, max_rain_date, since_day, updated_at)
  SELECT COALESCE(t.sid, w.sid), COALESCE(t.station_name, w.station_name),
         t.max_temp, t.max_temp_at, t.min_temp, t.min_temp_at, w.max_gust, w.max_gust_at,
         w.max_rain_day, w.max_rain_date, COALESCE(t.since_day, w.since_day), now()
  FROM t FULL JOIN w ON w.sid = t.sid
  ON CONFLICT (station_id) DO UPDATE SET
    station_name = EXCLUDED.station_name,
    max_temp = EXCLUDED.max_temp, max_temp_at = EXCLUDED.max_temp_at,
    min_temp = EXCLUDED.min_temp, min_temp_at = EXCLUDED.min_temp_at,
    max_gust = EXCLUDED.max_gust, max_gust_at = EXCLUDED.max_gust_at,
    max_rain_day = EXCLUDED.max_rain_day, max_rain_date = EXCLUDED.max_rain_date,
    since_day = EXCLUDED.since_day, updated_at = now();
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END;
$$;
REVOKE ALL ON FUNCTION public.rebuild_station_records() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rebuild_station_records() TO service_role;

SELECT cron.schedule('station-daily-log', '4-59/10 * * * *', $$SELECT public.refresh_station_daily_log();$$);

SELECT public.refresh_station_daily_log();
SELECT public.rebuild_station_records();
