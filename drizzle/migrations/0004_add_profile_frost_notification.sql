ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS notif_frost boolean NOT NULL DEFAULT false;

GRANT SELECT (notif_frost), INSERT (notif_frost), UPDATE (notif_frost) ON public.profiles TO authenticated;