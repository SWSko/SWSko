CREATE TABLE public.push_cooldowns (
  key text PRIMARY KEY,
  sent_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.push_cooldowns TO service_role;
ALTER TABLE public.push_cooldowns ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.claim_push_slot(_key text, _minutes integer)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE n int;
BEGIN
  INSERT INTO public.push_cooldowns(key, sent_at) VALUES (_key, now())
  ON CONFLICT (key) DO UPDATE SET sent_at = now()
    WHERE push_cooldowns.sent_at < now() - make_interval(mins => _minutes);
  GET DIAGNOSTICS n = ROW_COUNT;
  DELETE FROM public.push_cooldowns WHERE sent_at < now() - interval '2 days';
  RETURN n > 0;
END $$;
REVOKE ALL ON FUNCTION public.claim_push_slot(text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_push_slot(text, integer) TO service_role;