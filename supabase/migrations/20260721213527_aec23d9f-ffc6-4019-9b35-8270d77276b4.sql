
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS okres text;
CREATE INDEX IF NOT EXISTS reports_okres_idx ON public.reports(okres);
CREATE INDEX IF NOT EXISTS reports_created_at_idx ON public.reports(created_at DESC);

GRANT SELECT, INSERT ON public.reports TO anon;

DROP POLICY IF EXISTS "Ktokolvek moze vytvorit hlasenie" ON public.reports;
CREATE POLICY "Ktokolvek moze vytvorit hlasenie"
  ON public.reports FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    -- Anonymous rows: no author_id, must provide author_name
    (author_id IS NULL AND author_name IS NOT NULL AND length(trim(author_name)) BETWEEN 2 AND 60)
    OR
    -- Signed-in rows: author_id must equal current user
    (author_id = auth.uid())
  );
