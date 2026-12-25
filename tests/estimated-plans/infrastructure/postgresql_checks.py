SNAPSHOT = 'SELECT * FROM public.items ORDER BY id; SELECT * FROM public.denied;'
DENIED = 'EXPLAIN (FORMAT JSON) SELECT id FROM public.denied LIMIT 50;'
REVOKE = 'REVOKE SELECT (plain_value) ON public.items FROM plan_reader;'
HOLD = 'BEGIN; LOCK TABLE public.items IN ACCESS EXCLUSIVE MODE; SELECT pg_sleep(6); ROLLBACK;\n'
LOCKED = """
SELECT count(*) FROM pg_locks WHERE relation = 'public.items'::regclass
 AND mode = 'AccessExclusiveLock' AND granted;
"""
