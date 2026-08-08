GRANT SELECT, INSERT, UPDATE, DELETE ON public.reports TO authenticated;
GRANT INSERT ON public.reports TO anon;
GRANT ALL ON public.reports TO service_role;