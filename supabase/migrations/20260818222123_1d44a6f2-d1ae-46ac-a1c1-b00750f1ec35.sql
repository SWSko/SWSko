GRANT SELECT ON public.reports TO anon, authenticated;
CREATE POLICY "Hlasenia su verejne citatelne" ON public.reports FOR SELECT TO anon, authenticated USING (true);