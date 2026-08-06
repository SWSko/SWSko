CREATE TABLE public.flash_news (
  id uuid primary key default gen_random_uuid(),
  message text not null,
  severity text not null default 'info',
  is_active boolean not null default true,
  author_id uuid references auth.users(id) on delete set null,
  author_name text,
  published_at timestamptz not null default now(),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
GRANT SELECT ON public.flash_news TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.flash_news TO authenticated;
GRANT ALL ON public.flash_news TO service_role;
ALTER TABLE public.flash_news ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can read active flash news" ON public.flash_news FOR SELECT TO anon, authenticated
USING ((is_active = true AND (expires_at IS NULL OR expires_at > now())) OR has_role(auth.uid(),'admin') OR has_role(auth.uid(),'moderator'));
CREATE POLICY "Admins and moderators can manage flash news" ON public.flash_news FOR ALL TO authenticated
USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'moderator'))
WITH CHECK (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'moderator'));
CREATE TRIGGER update_flash_news_updated_at BEFORE UPDATE ON public.flash_news FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX idx_flash_news_published_at ON public.flash_news (published_at DESC);