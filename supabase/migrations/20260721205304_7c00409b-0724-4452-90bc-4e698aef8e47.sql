ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS legacy_data jsonb;
ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS author_name text;
ALTER TABLE public.encyclopedia_entries ADD COLUMN IF NOT EXISTS legacy_data jsonb;
ALTER TABLE public.encyclopedia_entries ADD COLUMN IF NOT EXISTS author_name text;
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS legacy_data jsonb;
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS author_name text;

-- Update updated_at triggers already exist via public.update_updated_at_column(); no need to re-create.