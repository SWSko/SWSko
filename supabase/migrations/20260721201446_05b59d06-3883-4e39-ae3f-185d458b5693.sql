
CREATE TYPE public.warning_level AS ENUM ('yellow', 'orange', 'red');

CREATE TYPE public.warning_phenomenon AS ENUM (
  'thunderstorm', 'wind', 'rain', 'snow', 'ice', 'fog', 'heat', 'cold', 'flood', 'other'
);

CREATE TABLE public.warnings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  phenomenon public.warning_phenomenon NOT NULL DEFAULT 'other',
  level public.warning_level NOT NULL DEFAULT 'yellow',
  regions TEXT[] NOT NULL DEFAULT '{}',
  valid_from TIMESTAMPTZ NOT NULL DEFAULT now(),
  valid_to TIMESTAMPTZ NOT NULL,
  author_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.warnings TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.warnings TO authenticated;
GRANT ALL ON public.warnings TO service_role;

ALTER TABLE public.warnings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Warnings are viewable by everyone"
  ON public.warnings FOR SELECT
  USING (true);

CREATE POLICY "Admins and moderators can create warnings"
  ON public.warnings FOR INSERT
  TO authenticated
  WITH CHECK (
    public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')
  );

CREATE POLICY "Admins and moderators can update warnings"
  ON public.warnings FOR UPDATE
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')
  );

CREATE POLICY "Admins and moderators can delete warnings"
  ON public.warnings FOR DELETE
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')
  );

CREATE INDEX warnings_valid_to_idx ON public.warnings(valid_to);
CREATE INDEX warnings_valid_from_idx ON public.warnings(valid_from);

CREATE TRIGGER update_warnings_updated_at
  BEFORE UPDATE ON public.warnings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
