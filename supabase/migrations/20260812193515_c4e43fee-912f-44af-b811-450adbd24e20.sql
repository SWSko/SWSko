DO $$
DECLARE t record;
BEGIN
  FOR t IN
    SELECT c.relname AS name
      FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE c.relkind = 'r' AND n.nspname = 'public'
  LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t.name);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t.name);
  END LOOP;
END;
$$;

GRANT SELECT ON public.articles TO anon;
GRANT SELECT ON public.categories TO anon;
GRANT SELECT ON public.encyclopedia_entries TO anon;
GRANT SELECT ON public.forecasts TO anon;
GRANT SELECT ON public.discussion_topics TO anon;
GRANT SELECT ON public.flash_news TO anon;
GRANT SELECT ON public.lightning_strikes TO anon;
GRANT SELECT ON public.wind_gusts TO anon;
GRANT SELECT ON public.daily_temp_extremes TO anon;
GRANT SELECT ON public.reports_archive TO anon;
GRANT SELECT ON public.station_history TO anon;
GRANT SELECT ON public.station_daily_extremes TO anon;
GRANT SELECT ON public.station_records TO anon;
GRANT SELECT ON public.content_views TO anon;
GRANT INSERT ON public.reports TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_subscriptions TO anon;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;