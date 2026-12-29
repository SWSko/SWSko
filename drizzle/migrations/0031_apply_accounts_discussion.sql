-- Pozor na poradie: najprv zverejniť web (Publish), až potom spustiť túto migráciu.
-- Diskusiu potom zapisuje už len server, priamy zápis z prehliadača sa tu vypína.

-- 1) Nový účet nemá verejné meno: celé meno z Google ani časť e-mailu sa nepreberá, človek si ho zvolí sám
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, avatar_url)
  VALUES (NEW.id, NEW.raw_user_meta_data->>'avatar_url')
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- 2) Archív hlásení si pamätá autora, aby sa pri zmazaní účtu dalo odstrániť aj jeho meno
ALTER TABLE public.reports_archive ADD COLUMN IF NOT EXISTS author_id uuid;
CREATE INDEX IF NOT EXISTS idx_reports_archive_author
  ON public.reports_archive (author_id) WHERE author_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.archive_deleted_report()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.reports_archive (
    id, typ_javu, lokalita, okres, text_hlasenia, obrazok_url,
    author_name, author_id, lat, lon, is_auto, created_at, country
  ) VALUES (
    OLD.id, OLD.typ_javu, OLD.lokalita, OLD.okres, OLD.text_hlasenia, OLD.obrazok_url,
    OLD.author_name, OLD.author_id, OLD.lat, OLD.lon, COALESCE(OLD.is_auto, false), OLD.created_at,
    COALESCE(OLD.country, 'SK')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN OLD;
END;
$$;

-- staršie záznamy: autora doplníme len tam, kde meno patrí práve jednému účtu
UPDATE public.reports_archive a
SET author_id = p.id
FROM (
  SELECT name, (array_agg(DISTINCT id))[1] AS id
  FROM (
    SELECT btrim(display_name) AS name, id FROM public.profiles
    UNION ALL
    SELECT btrim(username), id FROM public.profiles
  ) n
  WHERE name <> ''
  GROUP BY name
  HAVING count(DISTINCT id) = 1
) p
WHERE a.author_id IS NULL AND a.is_auto = false AND btrim(a.author_name) = p.name;

-- 3) Témy a príspevky zapisuje a maže len server (limit na používateľa, práva tímu)
REVOKE INSERT, UPDATE, DELETE ON public.discussion_topics FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.discussion_posts FROM anon, authenticated;
