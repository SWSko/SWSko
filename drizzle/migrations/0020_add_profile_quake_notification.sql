-- Opt-in na push upozornenia o zemetraseniach (predvolene vypnuté).
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS notif_quake boolean NOT NULL DEFAULT false;

GRANT SELECT (notif_quake), INSERT (notif_quake), UPDATE (notif_quake) ON public.profiles TO authenticated;
