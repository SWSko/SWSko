GRANT SELECT (
  id,
  username,
  display_name,
  avatar_url,
  bio,
  created_at,
  updated_at,
  old_id,
  favorite_places,
  notif_flash,
  notif_forecast,
  notif_article,
  notif_storm,
  favorite_stations,
  home_okres,
  notif_report,
  notif_storm_all
) ON public.profiles TO authenticated;

GRANT INSERT (
  id,
  username,
  display_name,
  avatar_url,
  bio,
  favorite_places,
  notif_flash,
  notif_forecast,
  notif_article,
  notif_storm,
  favorite_stations,
  home_okres,
  notif_report,
  notif_storm_all
) ON public.profiles TO authenticated;

GRANT UPDATE (
  username,
  display_name,
  avatar_url,
  bio,
  favorite_places,
  notif_flash,
  notif_forecast,
  notif_article,
  notif_storm,
  favorite_stations,
  home_okres,
  notif_report,
  notif_storm_all
) ON public.profiles TO authenticated;

GRANT ALL ON public.profiles TO service_role;