-- Nepovinná domáca obec v profile (predpoveď na úvode). Patrí k okresu v home_okres.
-- Riadky profilu číta a mení len jeho majiteľ (existujúce RLS politiky); anon prístup nedostane.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS home_obec text;

GRANT SELECT (home_obec), INSERT (home_obec), UPDATE (home_obec) ON public.profiles TO authenticated;
