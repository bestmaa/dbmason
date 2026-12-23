SELECT a.attname::text,t.typname::text,
 CASE WHEN a.attnotnull THEN 'NO' ELSE 'YES' END,a.attnum::text
 FROM pg_attribute a JOIN pg_type t ON t.oid=a.atttypid
 JOIN pg_class c ON c.oid=a.attrelid JOIN pg_namespace n ON n.oid=c.relnamespace
 LEFT JOIN pg_am am ON am.oid=c.relam
 WHERE n.nspname=$1 AND c.relname=$2 AND a.attnum>0 AND NOT a.attisdropped
 AND ((c.relkind='r' AND am.amname='heap' AND NOT c.relhasrules)
 OR (c.relkind='v' AND c.reloptions @> ARRAY['security_invoker=true','security_barrier=true']
 AND NOT EXISTS (SELECT FROM pg_rewrite w JOIN pg_depend d ON d.classid='pg_rewrite'::regclass
 AND d.objid=w.oid LEFT JOIN pg_class src ON d.refclassid='pg_class'::regclass AND src.oid=d.refobjid
 WHERE w.ev_class=c.oid AND (d.refclassid IN ('pg_proc'::regclass,'pg_operator'::regclass)
 OR (src.oid<>c.oid AND src.relkind<>'r')))))
 AND a.atttypid IN (16,20,21,23,25,700,701,1042,1043,1082,1083,1114,1184,1700,2950,3802)
 AND a.attgenerated='' AND a.attidentity IN ('','a','d')
 AND has_schema_privilege(n.oid,'USAGE') AND has_column_privilege(c.oid,a.attnum,'SELECT')
 AND EXISTS (SELECT FROM aclexplode(a.attacl) g WHERE g.grantee=(SELECT oid FROM pg_roles WHERE rolname=current_user)
 AND g.privilege_type='SELECT' AND NOT g.is_grantable)
 AND NOT EXISTS (SELECT FROM pg_policy p JOIN pg_depend d ON d.classid='pg_policy'::regclass
 AND d.objid=p.oid WHERE p.polrelid=c.oid AND d.refclassid IN ('pg_proc'::regclass,'pg_operator'::regclass))
 ORDER BY a.attnum LIMIT 513
