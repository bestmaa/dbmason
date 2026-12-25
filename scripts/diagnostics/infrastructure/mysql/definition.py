DEFINITION = """
-- Install in the monitored schema. Replace the dbmason schema grant if using a different name.
-- Provision the observer login separately. Keep the view owner locked.
CREATE USER 'dbmason_stats'@'localhost' ACCOUNT LOCK;
GRANT SELECT (TYPE, PROCESSLIST_ID, PROCESSLIST_COMMAND, PROCESSLIST_TIME)
  ON performance_schema.threads TO 'dbmason_stats'@'localhost';
GRANT SELECT (REQUESTING_THREAD_ID) ON performance_schema.data_lock_waits TO 'dbmason_stats'@'localhost';
GRANT SELECT (VARIABLE_NAME, VARIABLE_VALUE) ON performance_schema.global_status TO 'dbmason_stats'@'localhost';
GRANT SELECT (VARIABLE_NAME, VARIABLE_VALUE) ON performance_schema.global_variables TO 'dbmason_stats'@'localhost';
GRANT REFERENCES ON dbmason.* TO 'dbmason_stats'@'localhost';
CREATE DEFINER = 'dbmason_stats'@'localhost' FUNCTION dbmason_size_v1()
RETURNS BIGINT READS SQL DATA SQL SECURITY DEFINER
RETURN (SELECT IF(COUNT(*) <= 500 AND COUNT(*)=COUNT(bytes), SUM(bytes), NULL)
        FROM (SELECT DATA_LENGTH + INDEX_LENGTH AS bytes FROM information_schema.tables
              WHERE TABLE_SCHEMA='dbmason' AND TABLE_TYPE='BASE TABLE' LIMIT 501) sizes);
GRANT EXECUTE ON FUNCTION dbmason_size_v1 TO 'dbmason_stats'@'localhost';
CREATE DEFINER = 'dbmason_stats'@'localhost' SQL SECURITY DEFINER VIEW dbmason_metrics_v1 AS
SELECT
  CAST(s.connected AS UNSIGNED) - 1 AS connected,
  v.capacity,
  IF(v.enabled='ON', a.active, NULL) AS active,
  IF(v.enabled='ON', a.slow, NULL) AS slow,
  IF(v.enabled='ON', w.blocked, NULL) AS blocked,
  dbmason_size_v1() AS bytes,
  s.questions AS counter,
  UNIX_TIMESTAMP() - CAST(s.uptime AS UNSIGNED) AS started,
  0 AS reset_marker
FROM (
  SELECT MAX(IF(VARIABLE_NAME='Threads_connected',VARIABLE_VALUE,NULL)) AS connected,
    MAX(IF(VARIABLE_NAME='Questions',VARIABLE_VALUE,NULL)) AS questions,
    MAX(IF(VARIABLE_NAME='Uptime',VARIABLE_VALUE,NULL)) AS uptime
  FROM performance_schema.global_status
  WHERE VARIABLE_NAME IN ('Threads_connected','Questions','Uptime')
) s CROSS JOIN (
  SELECT MAX(IF(VARIABLE_NAME='max_connections',VARIABLE_VALUE,NULL)) AS capacity,
    MAX(IF(VARIABLE_NAME='performance_schema',VARIABLE_VALUE,NULL)) AS enabled
  FROM performance_schema.global_variables
  WHERE VARIABLE_NAME IN ('max_connections','performance_schema')
) v CROSS JOIN (
  SELECT COUNT(*) AS active, COUNT(IF(PROCESSLIST_TIME >= 5,1,NULL)) AS slow
  FROM performance_schema.threads
  WHERE TYPE='FOREGROUND' AND PROCESSLIST_ID <> CONNECTION_ID()
    AND PROCESSLIST_COMMAND NOT IN ('Sleep','Daemon')
) a CROSS JOIN (
  SELECT COUNT(DISTINCT REQUESTING_THREAD_ID) AS blocked FROM performance_schema.data_lock_waits
) w;
GRANT SELECT ON dbmason_metrics_v1 TO 'dbmason_observer'@'localhost';
"""
