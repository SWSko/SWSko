ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS country text NOT NULL DEFAULT 'SK';
ALTER TABLE public.reports_archive ADD COLUMN IF NOT EXISTS country text NOT NULL DEFAULT 'SK';
CREATE INDEX IF NOT EXISTS reports_country_created_idx ON public.reports (country, created_at DESC);

CREATE OR REPLACE FUNCTION public.archive_deleted_report()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.reports_archive (
    id, typ_javu, lokalita, okres, text_hlasenia, obrazok_url,
    author_name, lat, lon, is_auto, created_at, country
  ) VALUES (
    OLD.id, OLD.typ_javu, OLD.lokalita, OLD.okres, OLD.text_hlasenia, OLD.obrazok_url,
    OLD.author_name, OLD.lat, OLD.lon, COALESCE(OLD.is_auto, false), OLD.created_at,
    COALESCE(OLD.country, 'SK')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN OLD;
END;
$function$;