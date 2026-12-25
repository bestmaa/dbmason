"""Fixed MySQL 8.4 catalog projection for one explicitly selected database."""
import re

SQL = """
START TRANSACTION READ ONLY;
SELECT JSON_ARRAY(VERSION(),DATABASE(),CURRENT_USER());
SET SESSION max_execution_time=4000, lock_wait_timeout=1,
    show_gipk_in_create_table_and_information_schema=ON;
WITH scoped AS (
    SELECT TABLE_NAME,TABLE_TYPE,ENGINE FROM information_schema.tables
    WHERE BINARY TABLE_SCHEMA=BINARY DATABASE()
), tables AS (
    SELECT TABLE_NAME FROM scoped WHERE TABLE_TYPE='BASE TABLE' AND ENGINE='InnoDB'
), facts AS (
    SELECT JSON_ARRAY('table',TABLE_NAME,'',0,JSON_ARRAY()) AS item FROM tables
    UNION ALL
    SELECT JSON_ARRAY('column',c.TABLE_NAME,LOWER(c.COLUMN_NAME),c.ORDINAL_POSITION,
        JSON_ARRAY(c.COLUMN_TYPE,c.IS_NULLABLE,c.CHARACTER_SET_NAME,c.COLLATION_NAME))
    FROM information_schema.columns c JOIN tables t ON BINARY c.TABLE_NAME=BINARY t.TABLE_NAME
    WHERE BINARY c.TABLE_SCHEMA=BINARY DATABASE() AND c.DATA_TYPE NOT IN ('enum','set')
    UNION ALL
    SELECT JSON_ARRAY('index',s.TABLE_NAME,LOWER(s.INDEX_NAME),s.SEQ_IN_INDEX,
        JSON_ARRAY(LOWER(s.COLUMN_NAME),s.INDEX_TYPE,s.NON_UNIQUE,s.COLLATION,s.IS_VISIBLE))
    FROM information_schema.statistics s JOIN tables t ON BINARY s.TABLE_NAME=BINARY t.TABLE_NAME
    WHERE BINARY s.TABLE_SCHEMA=BINARY DATABASE() AND s.SUB_PART IS NULL AND s.COLUMN_NAME IS NOT NULL
    UNION ALL
    SELECT JSON_ARRAY('constraint',c.TABLE_NAME,LOWER(c.CONSTRAINT_NAME),k.ORDINAL_POSITION,
        JSON_ARRAY(c.CONSTRAINT_TYPE,LOWER(k.COLUMN_NAME),k.REFERENCED_TABLE_NAME,
          LOWER(k.REFERENCED_COLUMN_NAME),r.UPDATE_RULE,r.DELETE_RULE,r.MATCH_OPTION))
    FROM information_schema.table_constraints c JOIN tables t ON BINARY c.TABLE_NAME=BINARY t.TABLE_NAME
    JOIN information_schema.key_column_usage k ON BINARY k.TABLE_SCHEMA=BINARY c.TABLE_SCHEMA
      AND BINARY k.TABLE_NAME=BINARY c.TABLE_NAME AND BINARY k.CONSTRAINT_NAME=BINARY c.CONSTRAINT_NAME
    LEFT JOIN information_schema.referential_constraints r ON BINARY r.CONSTRAINT_SCHEMA=BINARY c.TABLE_SCHEMA
      AND BINARY r.TABLE_NAME=BINARY c.TABLE_NAME AND BINARY r.CONSTRAINT_NAME=BINARY c.CONSTRAINT_NAME
    WHERE BINARY c.TABLE_SCHEMA=BINARY DATABASE() AND c.CONSTRAINT_TYPE IN ('PRIMARY KEY','UNIQUE','FOREIGN KEY')
      AND (k.REFERENCED_TABLE_SCHEMA IS NULL OR BINARY k.REFERENCED_TABLE_SCHEMA=BINARY DATABASE())
), omitted AS (
    SELECT 1 FROM scoped WHERE TABLE_TYPE<>'BASE TABLE' OR ENGINE<>'InnoDB' OR ENGINE IS NULL
    UNION ALL
    SELECT 1 FROM information_schema.partitions WHERE BINARY TABLE_SCHEMA=BINARY DATABASE()
      AND PARTITION_NAME IS NOT NULL
    UNION ALL
    SELECT 1 FROM information_schema.columns WHERE BINARY TABLE_SCHEMA=BINARY DATABASE()
      AND (EXTRA<>'' OR COLUMN_DEFAULT IS NOT NULL OR DATA_TYPE IN ('enum','set'))
    UNION ALL
    SELECT 1 FROM information_schema.statistics WHERE BINARY TABLE_SCHEMA=BINARY DATABASE()
      AND (SUB_PART IS NOT NULL OR COLUMN_NAME IS NULL OR INDEX_TYPE<>'BTREE')
    UNION ALL
    SELECT 1 FROM information_schema.table_constraints WHERE BINARY TABLE_SCHEMA=BINARY DATABASE()
      AND CONSTRAINT_TYPE NOT IN ('PRIMARY KEY','UNIQUE','FOREIGN KEY')
    UNION ALL
    SELECT 1 FROM information_schema.key_column_usage WHERE BINARY TABLE_SCHEMA=BINARY DATABASE()
      AND REFERENCED_TABLE_SCHEMA IS NOT NULL AND BINARY REFERENCED_TABLE_SCHEMA<>BINARY DATABASE()
)
SELECT JSON_ARRAY('coverage',EXISTS (
    SELECT 1 FROM information_schema.schema_privileges
    WHERE BINARY TABLE_SCHEMA=BINARY DATABASE() AND PRIVILEGE_TYPE='REFERENCES'
      AND BINARY GRANTEE=BINARY CONCAT(QUOTE(SUBSTRING_INDEX(CURRENT_USER(),'@',1)),
        '@',QUOTE(SUBSTRING_INDEX(CURRENT_USER(),'@',-1)))
) AND @@lower_case_table_names=0,EXISTS (SELECT 1 FROM omitted),
    (SELECT COUNT(*) FROM (SELECT 1 FROM facts LIMIT 4097) bounded))
UNION ALL SELECT item FROM (SELECT item FROM facts LIMIT 4096) bounded;
ROLLBACK;
"""


def client(target, password):
    return ['mysql', '--no-defaults', '--no-login-paths', '--protocol=SOCKET', '--batch',
            '--raw', '--skip-column-names', '--connect-timeout=3', '--local-infile=0',
            '--socket=' + target['socket'], '--database=' + target['database'],
            '--user=' + target['user']], {'MYSQL_PWD': password}


def version(raw):
    match = re.fullmatch(r'(8\.4\.[0-9]{1,3})(?:-commercial)?', raw)
    return match[0] if match else None
