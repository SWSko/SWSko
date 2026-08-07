ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS favorite_places jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS notif_flash boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS notif_forecast boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS notif_article boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS notif_storm boolean NOT NULL DEFAULT true;

GRANT SELECT (favorite_places, notif_flash, notif_forecast, notif_article, notif_storm) ON public.profiles TO authenticated;
GRANT UPDATE (favorite_places, notif_flash, notif_forecast, notif_article, notif_storm) ON public.profiles TO authenticated;

ALTER TABLE public.push_subscriptions
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS push_subscriptions_user_id_idx ON public.push_subscriptions(user_id);