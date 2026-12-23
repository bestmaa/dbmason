pub const DATABASES: &str = "SELECT datname::text,'database'::text FROM pg_database
 WHERE datallowconn AND NOT datistemplate AND lower(datname) NOT IN ('postgres','template0','template1')
 AND datdba<>(SELECT oid FROM pg_roles WHERE rolname=current_user)
 AND has_database_privilege(oid,'CONNECT') AND strpos(lower(datname),lower($1))>0
 ORDER BY datname COLLATE \"C\" LIMIT 101 OFFSET $2";
pub const SCHEMAS: &str = "SELECT nspname::text,'schema'::text FROM pg_namespace
 WHERE left(lower(nspname),3)<>'pg_' AND lower(nspname)<>'information_schema'
 AND has_schema_privilege(oid,'USAGE') AND strpos(lower(nspname),lower($1))>0
 ORDER BY nspname COLLATE \"C\" LIMIT 101 OFFSET $2";
pub const VISIBLE: &str = "SELECT EXISTS(SELECT FROM pg_namespace WHERE nspname=$1
 AND left(lower(nspname),3)<>'pg_' AND lower(nspname)<>'information_schema'
 AND has_schema_privilege(oid,'USAGE'))";
pub const RELATIONS: &str = "SELECT c.relname::text,CASE c.relkind
 WHEN 'v' THEN 'view' WHEN 'm' THEN 'materialized view' WHEN 'p' THEN 'partitioned table'
 ELSE 'table' END FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname=$3 AND c.relkind IN ('r','p','v','m')
 AND has_schema_privilege(n.oid,'USAGE') AND has_any_column_privilege(c.oid,'SELECT')
 AND strpos(lower(c.relname),lower($1))>0 ORDER BY c.relname COLLATE \"C\" LIMIT 101 OFFSET $2";
