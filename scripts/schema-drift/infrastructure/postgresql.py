"""Fixed PostgreSQL 17 catalog projection for one explicitly selected schema."""

SQL = """
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL search_path TO pg_catalog;
SET LOCAL statement_timeout TO '4s';
SET LOCAL lock_timeout TO '1s';
SELECT json_build_array(current_setting('server_version_num'), current_database(), current_user);
WITH ns AS (
    SELECT oid FROM pg_namespace WHERE nspname=:'schema' AND has_schema_privilege(oid,'USAGE')
), tables AS (
    SELECT c.* FROM pg_class c JOIN ns ON ns.oid=c.relnamespace WHERE c.relkind='r'
), facts AS (
    SELECT jsonb_build_array('table',relname,'',0,jsonb_build_array()) AS item FROM tables
    UNION ALL
    SELECT jsonb_build_array('column',t.relname,a.attname,a.attnum,
        jsonb_build_array(format_type(a.atttypid,a.atttypmod),a.attnotnull))
    FROM tables t JOIN pg_attribute a ON a.attrelid=t.oid
    JOIN pg_type y ON y.oid=a.atttypid WHERE a.attnum>0 AND NOT a.attisdropped
      AND y.typnamespace='pg_catalog'::regnamespace
    UNION ALL
    SELECT jsonb_build_array('index',t.relname,i.relname,k.pos,
        jsonb_build_array(a.attname,am.amname,x.indisunique,x.indnullsnotdistinct,
            k.pos>x.indnkeyatts,x.indoption[k.pos::integer-1]))
    FROM tables t JOIN pg_index x ON x.indrelid=t.oid JOIN pg_class i ON i.oid=x.indexrelid
    JOIN pg_am am ON am.oid=i.relam CROSS JOIN LATERAL unnest(x.indkey) WITH ORDINALITY k(id,pos)
    JOIN pg_attribute a ON a.attrelid=t.oid AND a.attnum=k.id
    WHERE x.indexprs IS NULL AND x.indpred IS NULL AND x.indisvalid AND x.indisready
    UNION ALL
    SELECT jsonb_build_array('constraint',t.relname,c.conname,k.pos,
        jsonb_build_array(c.contype,a.attname,CASE WHEN target.relnamespace IN (SELECT oid FROM ns)
           THEN '' ELSE tn.nspname END,target.relname,b.attname,c.confupdtype,c.confdeltype,
           c.confmatchtype,c.condeferrable,c.condeferred,c.convalidated))
    FROM tables t JOIN pg_constraint c ON c.conrelid=t.oid
    CROSS JOIN LATERAL unnest(c.conkey) WITH ORDINALITY k(id,pos)
    JOIN pg_attribute a ON a.attrelid=t.oid AND a.attnum=k.id
    LEFT JOIN pg_class target ON target.oid=c.confrelid
    LEFT JOIN pg_namespace tn ON tn.oid=target.relnamespace
    LEFT JOIN pg_attribute b ON b.attrelid=c.confrelid AND b.attnum=c.confkey[k.pos::integer]
    WHERE c.contype IN ('p','u','f') AND (c.contype<>'f' OR target.relnamespace IN (SELECT oid FROM ns))
), omitted AS (
    SELECT 1 FROM pg_class WHERE relnamespace IN (SELECT oid FROM ns)
      AND relkind NOT IN ('r','i','t')
    UNION ALL
    SELECT 1 FROM tables t WHERE t.relpersistence<>'p' OR t.relrowsecurity
      OR EXISTS (SELECT 1 FROM pg_inherits h WHERE t.oid IN (h.inhrelid,h.inhparent))
      OR EXISTS (SELECT 1 FROM pg_trigger g WHERE g.tgrelid=t.oid AND NOT g.tgisinternal)
    UNION ALL
    SELECT 1 FROM pg_proc WHERE pronamespace IN (SELECT oid FROM ns)
    UNION ALL
    SELECT 1 FROM tables t JOIN pg_attribute a ON a.attrelid=t.oid JOIN pg_type y ON y.oid=a.atttypid
    WHERE a.attnum>0 AND NOT a.attisdropped AND (a.atthasdef OR a.attidentity<>''
      OR a.attgenerated<>'' OR y.typnamespace<>'pg_catalog'::regnamespace
      OR a.attcollation NOT IN (0,'pg_catalog.default'::regcollation))
    UNION ALL
    SELECT 1 FROM tables t JOIN pg_index x ON x.indrelid=t.oid JOIN pg_class i ON i.oid=x.indexrelid
    WHERE x.indexprs IS NOT NULL OR x.indpred IS NOT NULL OR NOT x.indisvalid OR NOT x.indisready
      OR i.reloptions IS NOT NULL
      OR EXISTS (SELECT 1 FROM unnest(x.indclass) k(id) JOIN pg_opclass o ON o.oid=k.id
         WHERE NOT o.opcdefault OR o.opcnamespace<>'pg_catalog'::regnamespace)
      OR EXISTS (SELECT 1 FROM unnest(x.indcollation) k(id)
         WHERE k.id NOT IN (0,'pg_catalog.default'::regcollation))
    UNION ALL
    SELECT 1 FROM tables t JOIN pg_constraint c ON c.conrelid=t.oid
    WHERE c.contype NOT IN ('p','u','f') OR (c.contype='f' AND c.confrelid NOT IN (SELECT oid FROM tables))
)
SELECT jsonb_build_array('coverage',EXISTS (SELECT 1 FROM ns),EXISTS (SELECT 1 FROM omitted),
    (SELECT count(*) FROM (SELECT 1 FROM facts LIMIT 4097) bounded))
UNION ALL SELECT item FROM (SELECT item FROM facts LIMIT 4096) bounded;
ROLLBACK;
"""


def client(target, password):
    return ['psql', '-XqAt', '-w', '-v', 'ON_ERROR_STOP=1', '-h', target['socket'],
            '-p', str(target['port']), '-d', target['database'], '-U', target['user'],
            '-v', 'schema=' + target['schema']], {'PGPASSWORD': password, 'PGCONNECT_TIMEOUT': '3'}


def version(raw):
    return raw if raw.isascii() and raw.isdigit() and len(raw) == 6 and raw.startswith('17') else None
