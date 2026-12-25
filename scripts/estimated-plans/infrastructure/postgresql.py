"""Only the disposable fixture owner provisions objects."""

CLIENT = ['psql', '-XqAtw', '-v', 'ON_ERROR_STOP=1', '-h', '127.0.0.1',
          '-U', 'plan_reader', '-d', 'dbmason']


def setup(password):
    return f"""
CREATE ROLE plan_reader LOGIN PASSWORD '{password}';
ALTER ROLE plan_reader SET log_min_error_statement = 'panic';
CREATE TABLE public.items (id integer PRIMARY KEY, indexed_value integer,
                           plain_value integer, hidden_note text);
INSERT INTO public.items SELECT i, i, i, 'private_sentinel' FROM generate_series(1, 4096) i;
CREATE INDEX hidden_index ON public.items (indexed_value);
ANALYZE public.items;
CREATE TABLE public.denied (id integer PRIMARY KEY);
INSERT INTO public.denied VALUES (1);
GRANT SELECT (id, indexed_value, plain_value) ON public.items TO plan_reader;
"""


GUARD = """
BEGIN READ ONLY;
SET LOCAL search_path = pg_catalog;
SET LOCAL statement_timeout = '5s';
SET LOCAL lock_timeout = '1s';
SET LOCAL idle_in_transaction_session_timeout = '8s';
SET LOCAL work_mem = '4MB';
SET LOCAL row_security = on;
SELECT CASE WHEN current_user = 'plan_reader' AND session_user = current_user
 AND current_database() = 'dbmason' AND current_setting('server_version_num')::int / 10000 = 17
 AND current_setting('transaction_read_only') = 'on'
 AND EXISTS (SELECT FROM pg_roles WHERE rolname = current_user AND NOT
   (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls))
 AND NOT EXISTS (SELECT FROM pg_auth_members WHERE member = current_user::regrole)
 AND NOT EXISTS (SELECT FROM pg_database WHERE datname = current_database()
   AND datdba = current_user::regrole)
 AND EXISTS (SELECT FROM pg_class c JOIN pg_am a ON c.relam = a.oid
   WHERE c.oid = 'public.items'::regclass AND a.amname = 'heap' AND c.relkind = 'r'
   AND NOT c.relhassubclass AND NOT c.relrowsecurity AND c.relowner <> current_user::regrole)
 AND has_schema_privilege('public', 'USAGE')
 AND NOT has_table_privilege('public.items', 'SELECT')
 AND NOT has_column_privilege('public.items', 'hidden_note', 'SELECT')
 AND (SELECT count(*) FROM information_schema.column_privileges
   WHERE grantee = current_user AND table_schema = 'public' AND table_name = 'items'
   AND column_name IN ('id','indexed_value','plain_value')
   AND privilege_type = 'SELECT' AND is_grantable = 'NO') = 3
 THEN 'ready' ELSE 'denied' END;
"""

READS = {
    'indexed': 'EXPLAIN (FORMAT JSON) SELECT id FROM public.items WHERE indexed_value = 827 LIMIT 50;',
    'unindexed': 'EXPLAIN (FORMAT JSON) SELECT id FROM public.items WHERE plain_value = 827 LIMIT 50;',
}

END = 'ROLLBACK;'
EXPECTED = b'ready\n'
OPERATORS = {'Limit', 'Index Scan', 'Index Only Scan', 'Seq Scan', 'Bitmap Heap Scan', 'Bitmap Index Scan'}


def project(data):
    if not isinstance(data, list) or len(data) != 1:
        raise ValueError
    node = data[0]['Plan']
    for depth in range(8):
        operator = node['Node Type']
        if operator not in OPERATORS or 'Actual Rows' in node or 'Actual Loops' in node:
            raise ValueError
        yield operator, node.get('Plan Rows'), node.get('Total Cost')
        children = node.get('Plans', [])
        if not isinstance(children, list) or len(children) > 1:
            raise ValueError
        if not children:
            return
        node = children[0]
    raise ValueError
