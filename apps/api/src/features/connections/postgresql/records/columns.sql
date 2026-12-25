SELECT a.attname::text,a.atttypid::int4,a.attnotnull,
 a.attnum=ANY(i.indkey),c.oid::text||':'||c.xmin::text||':'||i.indexrelid::text||':'||a.xmin::text,
 a.atttypid IN (23,25) AND a.attidentity='' AND a.attgenerated='' AND NOT a.atthasdef
 AND EXISTS(SELECT FROM aclexplode(a.attacl) g WHERE g.grantee=(SELECT oid FROM pg_roles WHERE rolname=current_user)
    AND g.privilege_type='SELECT' AND NOT g.is_grantable)
 AND (a.attcollation=0 OR EXISTS(SELECT FROM pg_collation co WHERE co.oid=a.attcollation AND co.collisdeterministic))
 FROM pg_class c JOIN pg_namespace n ON c.relnamespace=n.oid
 JOIN pg_attribute a ON a.attrelid=c.oid
 JOIN pg_index i ON i.indrelid=c.oid AND i.indisprimary AND i.indisvalid AND i.indisready
 JOIN pg_am am ON am.oid=c.relam
 WHERE n.nspname=$1 AND c.relname=$2 AND c.relkind='r' AND am.amname='heap'
 AND c.relpersistence='p' AND NOT (c.relhasrules OR c.relhastriggers OR c.relispartition OR c.relrowsecurity)
 AND NOT EXISTS(SELECT FROM pg_inherits h WHERE h.inhrelid=c.oid OR h.inhparent=c.oid)
 AND NOT EXISTS(SELECT FROM pg_constraint k WHERE (k.conrelid=c.oid AND k.contype NOT IN ('p','n')) OR k.confrelid=c.oid)
 AND NOT EXISTS(SELECT FROM pg_index x WHERE x.indrelid=c.oid AND NOT x.indisprimary)
 AND i.indnkeyatts=i.indnatts AND i.indimmediate AND i.indexprs IS NULL AND i.indpred IS NULL
 AND NOT EXISTS(SELECT FROM unnest(i.indclass) op JOIN pg_opclass o ON o.oid=op
   WHERE NOT o.opcdefault OR o.opcnamespace<>'pg_catalog'::regnamespace)
 AND has_table_privilege(c.oid,'SELECT') AND has_table_privilege(c.oid,$3)
 AND has_schema_privilege(n.oid,'USAGE') AND NOT has_schema_privilege(n.oid,'CREATE')
 AND a.attnum>0 AND NOT a.attisdropped ORDER BY a.attnum LIMIT 17
