CREATE TABLE public.reports_archive (
  id uuid PRIMARY KEY,
  typ_javu text NOT NULL,
  lokalita text NOT NULL,
  okres text,
  text_hlasenia text,
  obrazok_url text,
  author_name text,
  lat numeric,
  lon numeric,
  is_auto boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL,
  archived_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_reports_archive_created_at ON public.reports_archive (created_at DESC);
CREATE INDEX idx_reports_archive_okres ON public.reports_archive (okres);

GRANT SELECT ON public.reports_archive TO anon, authenticated;
GRANT ALL ON public.reports_archive TO service_role;
ALTER TABLE public.reports_archive ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Archive is publicly readable" ON public.reports_archive FOR SELECT USING (true);

CREATE OR REPLACE FUNCTION public.archive_deleted_report()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.reports_archive (
    id, typ_javu, lokalita, okres, text_hlasenia, obrazok_url,
    author_name, lat, lon, is_auto, created_at
  ) VALUES (
    OLD.id, OLD.typ_javu, OLD.lokalita, OLD.okres, OLD.text_hlasenia, OLD.obrazok_url,
    OLD.author_name, OLD.lat, OLD.lon, COALESCE(OLD.is_auto, false), OLD.created_at
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN OLD;
END;
$$;

CREATE TRIGGER trg_reports_archive
AFTER DELETE ON public.reports
FOR EACH ROW EXECUTE FUNCTION public.archive_deleted_report();

CREATE TABLE public.station_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  station_id text NOT NULL,
  station_name text NOT NULL,
  measured_at timestamptz NOT NULL,
  temp numeric,
  wind numeric,
  gust numeric,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (station_id, measured_at)
);

CREATE INDEX idx_station_history_lookup ON public.station_history (station_id, measured_at DESC);

GRANT SELECT ON public.station_history TO anon, authenticated;
GRANT ALL ON public.station_history TO service_role;
ALTER TABLE public.station_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Station history is publicly readable" ON public.station_history FOR SELECT USING (true);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'archive-cleanup') THEN
    PERFORM cron.unschedule('archive-cleanup');
  END IF;
END $$;

SELECT cron.schedule(
  'archive-cleanup',
  '17 * * * *',
  $$DELETE FROM public.reports_archive WHERE created_at < now() - interval '30 days';
    DELETE FROM public.station_history WHERE measured_at < now() - interval '48 hours';$$
);