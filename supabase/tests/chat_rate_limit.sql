-- Self-check for the chat rate limiter. Run against a scratch database after
-- the migrations, e.g. `psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/chat_rate_limit.sql`.
-- Everything runs in a transaction that is rolled back.
BEGIN;
DO $$
DECLARE i INTEGER;
BEGIN
  DELETE FROM public.chat_rate_limits;

  -- 3 per minute: requests 1-3 pass, the 4th is blocked.
  FOR i IN 1..3 LOOP
    ASSERT public.chat_rate_limit('ip-a', 3, 100, 1000) IS NULL, 'request ' || i || ' should pass';
  END LOOP;
  ASSERT public.chat_rate_limit('ip-a', 3, 100, 1000) = 'minute', '4th request in a minute should be blocked';

  -- Another IP is not affected.
  ASSERT public.chat_rate_limit('ip-b', 3, 100, 1000) IS NULL, 'other IP should pass';

  -- Daily cap: a minute-blocked request did not use up the day budget (3 counted so far for ip-a).
  ASSERT public.chat_rate_limit('ip-c', 100, 2, 1000) IS NULL, 'day 1';
  ASSERT public.chat_rate_limit('ip-c', 100, 2, 1000) IS NULL, 'day 2';
  ASSERT public.chat_rate_limit('ip-c', 100, 2, 1000) = 'day', 'day cap should block';

  -- Site-wide cap: 6 requests have passed so far today (ip-a x3, ip-b, ip-c x2).
  ASSERT public.chat_rate_limit('ip-d', 100, 100, 7) IS NULL, 'global 7th passes';
  ASSERT public.chat_rate_limit('ip-e', 100, 100, 7) = 'global', 'global cap should block';

  -- Buckets older than 2 days are cleaned up on the next call.
  INSERT INTO public.chat_rate_limits (ip_hash, kind, bucket) VALUES ('old', 'd', now() - INTERVAL '3 days');
  PERFORM public.chat_rate_limit('ip-f', 100, 100, 1000);
  ASSERT NOT EXISTS (SELECT 1 FROM public.chat_rate_limits WHERE ip_hash = 'old'), 'old rows should be deleted';

  RAISE NOTICE 'chat_rate_limit self-check passed';
END $$;
ROLLBACK;
