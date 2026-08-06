DROP INDEX IF EXISTS public.reports_auto_key_uidx;
CREATE UNIQUE INDEX reports_auto_key_uidx ON public.reports (auto_key);