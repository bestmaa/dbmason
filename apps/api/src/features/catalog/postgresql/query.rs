pub(super) const TABLES: &str = "SELECT n.nspname::text, c.relname::text,
    CASE c.relkind WHEN 'r' THEN 'table' WHEN 'p' THEN 'partitioned-table'
        WHEN 'v' THEN 'view' WHEN 'm' THEN 'materialized-view' WHEN 'f' THEN 'foreign-table' END,
    CASE WHEN c.reltuples >= 0 THEN c.reltuples::bigint::text END,
    CASE WHEN c.relkind IN ('r', 'p', 'm') THEN pg_total_relation_size(c.oid)::text END
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE c.relkind IN ('r','p','v','m','f') AND n.nspname <> 'information_schema'
      AND left(n.nspname, 3) <> 'pg_' AND has_schema_privilege(n.oid, 'USAGE')
      AND has_table_privilege(c.oid, 'SELECT')
    ORDER BY n.nspname, c.relname LIMIT 101";
