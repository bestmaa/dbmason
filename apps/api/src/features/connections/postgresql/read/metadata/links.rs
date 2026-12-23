pub const SQL: &str = "SELECT a.attname::text,ns.nspname::text,d.relname::text,b.attname::text
 FROM pg_catalog.pg_constraint k JOIN pg_catalog.pg_class c ON c.oid=k.conrelid
 JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
 JOIN pg_catalog.pg_class d ON d.oid=k.confrelid JOIN pg_catalog.pg_namespace ns ON ns.oid=d.relnamespace
 CROSS JOIN LATERAL unnest(k.conkey,k.confkey) WITH ORDINALITY pairs(src,dst,seq)
 JOIN pg_catalog.pg_attribute a ON a.attrelid=c.oid AND a.attnum=pairs.src
 JOIN pg_catalog.pg_attribute b ON b.attrelid=d.oid AND b.attnum=pairs.dst
 WHERE n.nspname=$1 AND c.relname=$2 AND k.contype='f' AND c.relkind='r' AND d.relkind='r'
 AND has_schema_privilege(n.oid,'USAGE') AND has_table_privilege(c.oid,'SELECT')
 AND has_schema_privilege(ns.oid,'USAGE') AND has_table_privilege(d.oid,'SELECT')
 AND left(ns.nspname,3)<>'pg_' AND ns.nspname<>'information_schema'
 ORDER BY k.oid,pairs.seq LIMIT 201";
