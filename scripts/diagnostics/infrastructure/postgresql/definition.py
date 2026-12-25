DEFINITION = """
-- Install in the monitored database as a trusted administrator after reviewing the definitions.
-- The owner has no login. Provision the observer login separately.
BEGIN;
CREATE ROLE dbmason_stats NOLOGIN;
GRANT pg_read_all_stats TO dbmason_stats;
CREATE FUNCTION public.dbmason_metrics_v1()
RETURNS TABLE (connected bigint,capacity integer,active bigint,slow bigint,blocked bigint,
               bytes bigint,counter bigint,started bigint,reset bigint)
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $read$
WITH activity AS (
  SELECT count(*) AS connected,
    count(*) FILTER (WHERE state = 'active') AS active,
    count(*) FILTER (WHERE state = 'active'
      AND query_start <= statement_timestamp() - interval '5 seconds') AS slow,
    count(*) FILTER (WHERE wait_event_type = 'Lock') AS blocked,
    bool_or(state IS NULL OR state = 'disabled') AS incomplete
  FROM pg_catalog.pg_stat_activity
  WHERE backend_type = 'client backend' AND pid <> pg_backend_pid()
), tracking AS (
  SELECT current_setting('track_activities')::boolean AND NOT coalesce(incomplete, false) AS ok
  FROM activity
)
SELECT connected,
  current_setting('max_connections')::int - current_setting('reserved_connections')::int
    - current_setting('superuser_reserved_connections')::int AS capacity,
  CASE WHEN ok THEN active END AS active,
  CASE WHEN ok THEN slow END AS slow,
  CASE WHEN ok THEN blocked END AS blocked,
  pg_database_size(current_database()) AS bytes,
  CASE WHEN current_setting('track_counts')::boolean THEN xact_commit + xact_rollback END AS counter,
  extract(epoch FROM pg_postmaster_start_time())::bigint AS started,
  coalesce(extract(epoch FROM stats_reset)::bigint, 0) AS reset
FROM activity CROSS JOIN tracking CROSS JOIN pg_catalog.pg_stat_database
WHERE datname = current_database();
$read$;
ALTER FUNCTION public.dbmason_metrics_v1() OWNER TO dbmason_stats;
REVOKE ALL ON FUNCTION public.dbmason_metrics_v1() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.dbmason_metrics_v1() TO dbmason_observer;
COMMIT;
"""
