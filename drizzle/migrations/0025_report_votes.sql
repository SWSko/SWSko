-- Hlasy k hláseniam (palec hore / dole). Zapisuje a číta len server (service role).
-- voter: 'u:<id používateľa>' alebo 'a:<anonymné ID prehliadača>' – jeden hlas na hlásenie.
CREATE TABLE IF NOT EXISTS public.report_votes (
  report_id uuid NOT NULL REFERENCES public.reports(id) ON DELETE CASCADE,
  voter text NOT NULL CHECK (char_length(voter) BETWEEN 3 AND 80),
  vote smallint NOT NULL CHECK (vote IN (-1, 1)),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (report_id, voter)
);

REVOKE ALL ON public.report_votes FROM anon, authenticated;
GRANT ALL ON public.report_votes TO service_role;
ALTER TABLE public.report_votes ENABLE ROW LEVEL SECURITY;

-- Súčty hlasov pre platné hlásenia a hlas toho, kto sa pýta.
CREATE OR REPLACE FUNCTION public.report_vote_counts(_voter text)
RETURNS TABLE (report_id uuid, likes integer, dislikes integer, mine integer)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT v.report_id,
         (count(*) FILTER (WHERE v.vote = 1))::integer,
         (count(*) FILTER (WHERE v.vote = -1))::integer,
         COALESCE(max(v.vote) FILTER (WHERE v.voter = _voter), 0)::integer
  FROM public.report_votes v
  GROUP BY v.report_id
$$;

REVOKE ALL ON FUNCTION public.report_vote_counts(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.report_vote_counts(text) TO service_role;
