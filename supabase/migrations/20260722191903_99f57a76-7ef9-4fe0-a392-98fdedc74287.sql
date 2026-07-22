
-- Fix 1: Restrict anonymous read access on profiles to non-sensitive columns only.
-- Revoke blanket SELECT and grant only safe columns to anon and authenticated.
REVOKE SELECT ON public.profiles FROM anon;
REVOKE SELECT ON public.profiles FROM authenticated;
GRANT SELECT (id, username, display_name, avatar_url, bio, created_at, updated_at) ON public.profiles TO anon;
GRANT SELECT (id, username, display_name, avatar_url, bio, created_at, updated_at) ON public.profiles TO authenticated;
-- service_role keeps full access for legacy-login upgrade flow.

-- Fix 2: Prevent anonymous impersonation via arbitrary author_name on reports.
-- Anonymous submissions must be truly anonymous (no author_name). Named
-- submissions require an authenticated session tied to auth.uid().
DROP POLICY IF EXISTS "Ktokolvek moze vytvorit hlasenie" ON public.reports;

CREATE POLICY "Anonym moze vytvorit anonymne hlasenie"
  ON public.reports
  FOR INSERT
  TO anon
  WITH CHECK (
    author_id IS NULL
    AND author_name IS NULL
  );

CREATE POLICY "Prihlaseny pouzivatel moze vytvorit hlasenie"
  ON public.reports
  FOR INSERT
  TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND (
      author_name IS NULL
      OR (length(btrim(author_name)) BETWEEN 2 AND 60)
    )
  );
