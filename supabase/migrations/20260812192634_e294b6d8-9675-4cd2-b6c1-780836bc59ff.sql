ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS quiet_hours_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS quiet_from smallint NOT NULL DEFAULT 22,
  ADD COLUMN IF NOT EXISTS quiet_to smallint NOT NULL DEFAULT 7,
  ADD COLUMN IF NOT EXISTS quiet_allow_severe boolean NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS public.job_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job text NOT NULL,
  ok boolean NOT NULL,
  detail jsonb,
  error text,
  duration_ms integer,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.job_runs TO authenticated;
GRANT ALL ON public.job_runs TO service_role;

ALTER TABLE public.job_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can read job runs"
ON public.job_runs FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE INDEX IF NOT EXISTS job_runs_job_created_idx ON public.job_runs (job, created_at DESC);