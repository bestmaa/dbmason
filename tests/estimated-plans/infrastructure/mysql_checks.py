SNAPSHOT = 'SELECT * FROM dbmason.items ORDER BY id; SELECT * FROM dbmason.denied;'
DENIED = 'EXPLAIN FORMAT=JSON SELECT id FROM dbmason.denied LIMIT 50;'
REVOKE = "REVOKE SELECT (plain_value) ON dbmason.items FROM 'plan_reader'@'localhost';"
HOLD = 'LOCK TABLES dbmason.items WRITE; SELECT SLEEP(6); UNLOCK TABLES;\n'
LOCKED = """
SELECT count(*) FROM performance_schema.metadata_locks WHERE object_schema='dbmason'
 AND object_name='items' AND lock_type='SHARED_NO_READ_WRITE' AND lock_status='GRANTED';
"""
