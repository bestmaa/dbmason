"""MySQL 8.4 JSON v1 and the private fixture that produces it."""

CLIENT = ['mysql', '--no-defaults', '--batch', '--raw', '--skip-column-names',
          '--unbuffered', '--skip-reconnect', '--protocol=socket', '-u', 'plan_reader', 'dbmason']


def setup(password):
    return f"""
CREATE USER 'plan_reader'@'localhost' IDENTIFIED BY '{password}';
CREATE TABLE dbmason.items (id INT PRIMARY KEY, indexed_value INT,
                           plain_value INT, hidden_note TEXT, INDEX hidden_index (indexed_value))
                           ENGINE=InnoDB;
INSERT INTO dbmason.items WITH RECURSIVE seq(i) AS (
  SELECT 1 UNION ALL SELECT i+1 FROM seq WHERE i < 1000
) SELECT i, i, i, 'private_sentinel' FROM seq;
ANALYZE TABLE dbmason.items;
CREATE TABLE dbmason.denied (id INT PRIMARY KEY);
INSERT INTO dbmason.denied VALUES (1);
GRANT SELECT (id, indexed_value, plain_value) ON dbmason.items TO 'plan_reader'@'localhost';
"""


GUARD = """
SET SESSION max_execution_time=5000, lock_wait_timeout=1, innodb_lock_wait_timeout=1,
 tmp_table_size=4194304, max_heap_table_size=4194304, explain_json_format_version=1;
START TRANSACTION READ ONLY;
SELECT IF(CURRENT_USER()='plan_reader@localhost' AND DATABASE()='dbmason'
 AND VERSION() LIKE '8.4.%' AND CURRENT_ROLE()='NONE'
 AND EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='dbmason'
   AND table_name='items' AND table_type='BASE TABLE' AND engine='InnoDB')
 AND (SELECT count(*) FROM information_schema.column_privileges
   WHERE grantee='''plan_reader''@''localhost''' AND table_schema='dbmason'
   AND table_name='items' AND column_name IN ('id','indexed_value','plain_value')
   AND privilege_type='SELECT' AND is_grantable='NO')=3,
 'ready','denied');
SHOW GRANTS;
SELECT 'checked';
"""

READS = {
    'indexed': 'EXPLAIN FORMAT=JSON SELECT id FROM dbmason.items WHERE indexed_value = 827 LIMIT 50;',
    'unindexed': 'EXPLAIN FORMAT=JSON SELECT id FROM dbmason.items WHERE plain_value = 827 LIMIT 50;',
}

END = 'ROLLBACK;'
EXPECTED = (
    b'ready\nGRANT USAGE ON *.* TO `plan_reader`@`localhost`\n'
    b'GRANT SELECT (`id`, `indexed_value`, `plain_value`) ON `dbmason`.`items` '
    b'TO `plan_reader`@`localhost`\nchecked\n'
)
ACCESS = {'ALL', 'index', 'ref', 'range', 'const'}


def project(data):
    block = data['query_block']
    table = block['table']
    access = table['access_type']
    if access not in ACCESS or 'nested_loop' in block or 'actual_rows' in table:
        raise ValueError
    yield access, table.get('rows_examined_per_scan'), block.get('cost_info', {}).get('query_cost')
