SELECT c.relname::text FROM pg_catalog.pg_class c
 JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname=$1 AND c.relkind IN ('r','v') AND has_schema_privilege(n.oid,'USAGE')
 AND c.relname::text ~ '^[A-Za-z0-9_]+$' AND strpos(lower(c.relname),lower($2))>0
 AND EXISTS(SELECT FROM pg_catalog.pg_attribute a WHERE a.attrelid=c.oid AND a.attnum>0
 AND NOT a.attisdropped AND has_column_privilege(c.oid,a.attnum,'SELECT')
 AND EXISTS(SELECT FROM aclexplode(a.attacl) g WHERE g.grantee=(SELECT oid FROM pg_roles WHERE rolname=current_user)
 AND g.privilege_type='SELECT' AND NOT g.is_grantable))
 ORDER BY c.relname COLLATE "C" LIMIT 26
