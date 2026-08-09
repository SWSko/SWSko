DROP POLICY IF EXISTS "Authenticated can read public profile fields" ON public.profiles;
DROP POLICY IF EXISTS "Users can manage own profile" ON public.profiles;

GRANT SELECT (id, username, display_name, avatar_url, bio, created_at, updated_at, favorite_places, favorite_stations, home_okres, notif_flash, notif_forecast, notif_article, notif_storm, notif_report, notif_storm_all, notif_wind) ON public.profiles TO authenticated;
GRANT INSERT (id, username, display_name, avatar_url, bio, favorite_places, favorite_stations, home_okres, notif_flash, notif_forecast, notif_article, notif_storm, notif_report, notif_storm_all, notif_wind) ON public.profiles TO authenticated;
GRANT UPDATE (username, display_name, avatar_url, bio, favorite_places, favorite_stations, home_okres, notif_flash, notif_forecast, notif_article, notif_storm, notif_report, notif_storm_all, notif_wind) ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

CREATE POLICY "Users can read own profile"
ON public.profiles
FOR SELECT
TO authenticated
USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
ON public.profiles
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update own profile"
ON public.profiles
FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);