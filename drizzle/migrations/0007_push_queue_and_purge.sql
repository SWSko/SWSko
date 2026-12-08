CREATE TABLE public.push_queue (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  subscription_id uuid NOT NULL,
  content jsonb NOT NULL,
  urgency text NOT NULL DEFAULT 'high' CHECK (urgency IN ('high', 'normal')),
  ttl integer NOT NULL DEFAULT 1800 CHECK (ttl > 0),
  expires_at timestamptz NOT NULL,
  attempts smallint NOT NULL DEFAULT 0,
  claimed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.push_queue TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.push_queue_id_seq TO service_role;

ALTER TABLE public.push_queue ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Only the server reads the push queue"
  ON public.push_queue FOR SELECT TO service_role USING (true);

CREATE INDEX idx_push_queue_expires ON public.push_queue (expires_at);

-- Vyzdvihne dávku čakajúcich upozornení; súbežné behy si položky neberú navzájom.
CREATE OR REPLACE FUNCTION public.claim_push_queue(_limit integer DEFAULT 40)
RETURNS TABLE (
  id bigint,
  subscription_id uuid,
  endpoint text,
  p256dh text,
  auth text,
  content jsonb,
  urgency text,
  ttl integer
)
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.push_queue q
  WHERE q.expires_at < now()
     OR q.attempts >= 3
     OR NOT EXISTS (SELECT 1 FROM public.push_subscriptions s WHERE s.id = q.subscription_id);

  RETURN QUERY
  WITH picked AS (
    SELECT q.id
    FROM public.push_queue q
    WHERE q.claimed_at IS NULL OR q.claimed_at < now() - interval '2 minutes'
    ORDER BY q.id
    LIMIT GREATEST(1, LEAST(_limit, 40))
    FOR UPDATE SKIP LOCKED
  ),
  taken AS (
    UPDATE public.push_queue q
    SET claimed_at = now(), attempts = q.attempts + 1
    FROM picked
    WHERE q.id = picked.id
    RETURNING q.id, q.subscription_id, q.content, q.urgency, q.ttl
  )
  SELECT t.id, s.id, s.endpoint, s.p256dh, s.auth, t.content, t.urgency, t.ttl
  FROM taken t
  JOIN public.push_subscriptions s ON s.id = t.subscription_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.claim_push_queue(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_push_queue(integer) TO service_role;

-- Čistenie vypršaného obsahu; spúšťa ho plánovač, nie čítanie stránky.
CREATE OR REPLACE FUNCTION public.purge_expired_content()
RETURNS void
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.flash_news
  WHERE expires_at IS NOT NULL AND expires_at < now();

  DELETE FROM public.notifications
  WHERE type = 'report' AND created_at < now() - interval '45 minutes';

  DELETE FROM public.notifications
  WHERE created_at < now() - interval '24 hours';

  DELETE FROM public.notifications n
  WHERE n.type = 'flash'
    AND btrim(coalesce(n.body, '')) <> ''
    AND NOT EXISTS (
      SELECT 1 FROM public.flash_news f
      WHERE f.is_active
        AND (starts_with(coalesce(f.message, ''), btrim(n.body))
          OR starts_with(btrim(n.body), coalesce(f.message, '')))
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.purge_expired_content() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_expired_content() TO service_role;