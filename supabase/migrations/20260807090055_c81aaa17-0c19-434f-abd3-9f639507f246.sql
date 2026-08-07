ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS home_okres text,
  ADD COLUMN IF NOT EXISTS notif_report boolean NOT NULL DEFAULT true;