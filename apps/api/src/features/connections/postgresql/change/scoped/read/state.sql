WITH target AS (
 SELECT r.oid AS subject, m.oid AS manager, m.rolsuper AS privileged,
        json_build_array(r.oid,r.xmin,m.oid,m.xmin,d.oid,d.datdba,n.oid,n.nspowner,
                         c.oid,c.relowner,c.relfilenode,k.oid,k.xmin)::text AS identity,
        json_build_array(d.xmin,n.xmin,c.xmin,f.oid,f.xmin,g.oid,g.xmin)::text AS revision,
        CASE $2 WHEN 'database' THEN d.datdba WHEN 'schema' THEN n.nspowner
          WHEN 'table' THEN c.relowner WHEN 'sequence' THEN c.relowner ELSE k.oid END AS owner,
        CASE $2 WHEN 'database' THEN coalesce(d.datacl,acldefault('d',d.datdba))
          WHEN 'schema' THEN coalesce(n.nspacl,acldefault('n',n.nspowner))
          WHEN 'table' THEN coalesce(c.relacl,acldefault('r',c.relowner))
          WHEN 'sequence' THEN coalesce(c.relacl,acldefault('s',c.relowner))
          ELSE f.defaclacl END AS acl,
        g.defaclacl AS global_acl
 FROM pg_authid r
 JOIN pg_authid m ON m.rolname=current_user
 JOIN pg_database d ON d.datname=current_database() AND NOT d.datistemplate
 LEFT JOIN pg_namespace n ON n.nspname=$3
 LEFT JOIN pg_class c ON c.relnamespace=n.oid AND c.relname=$4
 LEFT JOIN pg_authid k ON k.rolname=$5 AND k.oid>=16384
 LEFT JOIN pg_default_acl f ON f.defaclrole=k.oid AND f.defaclnamespace=n.oid
   AND f.defaclobjtype=CASE WHEN $2='futureTables' THEN 'r' ELSE 'S' END::"char"
 LEFT JOIN pg_default_acl g ON g.defaclrole=k.oid AND g.defaclnamespace=0
   AND g.defaclobjtype=CASE WHEN $2='futureTables' THEN 'r' ELSE 'S' END::"char"
 WHERE r.oid=$1::text::oid AND current_user=session_user
   AND current_setting('server_version_num')::int >= 170000
   AND ($2='database' OR n.oid IS NOT NULL)
   AND ($2 NOT IN ('futureTables','futureSequences') OR
       (k.oid<>r.oid AND has_schema_privilege(k.oid,n.oid,'CREATE')))
   AND ($2 NOT IN ('table','sequence') OR
       (c.relkind=CASE WHEN $2='table' THEN 'r' ELSE 'S' END::"char"
        AND c.relpersistence='p' AND NOT c.relrowsecurity
        AND NOT EXISTS(SELECT FROM pg_inherits i WHERE c.oid IN(i.inhrelid,i.inhparent))
        AND NOT EXISTS(SELECT FROM pg_attribute a WHERE a.attrelid=c.oid AND a.attacl IS NOT NULL)))
)
SELECT identity,revision,
       EXISTS(SELECT FROM aclexplode(acl) WHERE grantee=subject AND privilege_type=$6),
       EXISTS(SELECT FROM aclexplode(acl || global_acl) WHERE grantee=0 AND privilege_type=$6)
FROM target
WHERE owner<>subject AND (privileged OR manager=owner)
  AND coalesce(cardinality(acl),0)<256 AND coalesce(cardinality(global_acl),0)<256
  AND NOT EXISTS(SELECT FROM aclexplode(acl) WHERE grantee=subject AND (is_grantable OR grantor<>owner))
  AND NOT EXISTS(SELECT FROM aclexplode(global_acl) WHERE grantee=subject AND privilege_type=$6)
