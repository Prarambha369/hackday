-- Per-IP rate limit for the public `chat` edge function, so nobody can script
-- requests and spend the AI key. Only the function (service role) touches this.

CREATE TABLE public.chat_rate_limits (
  ip_hash TEXT NOT NULL,          -- sha-256 of the client IP, or '*' for the site-wide cap
  kind CHAR(1) NOT NULL,          -- 'm' = per-minute bucket, 'd' = per-day bucket
  bucket TIMESTAMPTZ NOT NULL,
  hits INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (ip_hash, kind, bucket)
);
CREATE INDEX idx_chat_rate_limits_bucket ON public.chat_rate_limits (bucket);

ALTER TABLE public.chat_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.chat_rate_limits FROM anon, authenticated;

-- Counts one request and returns NULL if it may go ahead, or which limit it hit:
-- 'minute' / 'day' (this IP) or 'global' (whole site per day).
CREATE FUNCTION public.chat_rate_limit(
  p_ip_hash TEXT,
  p_per_minute INTEGER,
  p_per_day INTEGER,
  p_global_per_day INTEGER
) RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  n INTEGER;
BEGIN
  -- Old buckets are useless; the table stays at a few rows per active IP.
  DELETE FROM chat_rate_limits WHERE bucket < now() - INTERVAL '2 days';

  INSERT INTO chat_rate_limits AS t (ip_hash, kind, bucket)
  VALUES (p_ip_hash, 'm', date_trunc('minute', now()))
  ON CONFLICT (ip_hash, kind, bucket) DO UPDATE SET hits = t.hits + 1
  RETURNING hits INTO n;
  IF n > p_per_minute THEN RETURN 'minute'; END IF;

  INSERT INTO chat_rate_limits AS t (ip_hash, kind, bucket)
  VALUES (p_ip_hash, 'd', date_trunc('day', now()))
  ON CONFLICT (ip_hash, kind, bucket) DO UPDATE SET hits = t.hits + 1
  RETURNING hits INTO n;
  IF n > p_per_day THEN RETURN 'day'; END IF;

  INSERT INTO chat_rate_limits AS t (ip_hash, kind, bucket)
  VALUES ('*', 'd', date_trunc('day', now()))
  ON CONFLICT (ip_hash, kind, bucket) DO UPDATE SET hits = t.hits + 1
  RETURNING hits INTO n;
  IF n > p_global_per_day THEN RETURN 'global'; END IF;

  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.chat_rate_limit(TEXT, INTEGER, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.chat_rate_limit(TEXT, INTEGER, INTEGER, INTEGER) TO service_role;
