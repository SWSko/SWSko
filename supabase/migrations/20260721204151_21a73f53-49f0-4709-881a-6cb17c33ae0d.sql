ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS old_id integer;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS legacy_password_hash text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS legacy_data jsonb;
ALTER TABLE public.forecasts ADD COLUMN IF NOT EXISTS old_id integer;

CREATE TABLE public.reports (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  old_id integer,
  typ_javu text NOT NULL,
  lokalita text NOT NULL,
  text_hlasenia text,
  obrazok_url text,
  author_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  author_name text,
  lat numeric(10,8),
  lon numeric(11,8),
  upvotes integer NOT NULL DEFAULT 0,
  downvotes integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.reports TO authenticated;
GRANT ALL ON public.reports TO service_role;
GRANT SELECT ON public.reports TO anon;

ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Verejnost moze citat hlásenia" ON public.reports FOR SELECT TO anon USING (true);
CREATE POLICY "Autor moze spravovat vlastne hlásenia" ON public.reports FOR ALL TO authenticated USING (auth.uid() = author_id) WITH CHECK (auth.uid() = author_id);
CREATE POLICY "Admin a moderator mozu spravovat všetky hlásenia" ON public.reports FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')) WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'));

CREATE TRIGGER update_reports_updated_at BEFORE UPDATE ON public.reports FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();