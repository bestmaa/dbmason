WITH target AS (
    SELECT r.oid AS subject, r.rolcanlogin AS login, d.oid AS db, n.oid AS ns,
           c.oid AS rel, c.relowner AS owner, coalesce(c.relacl,acldefault('r',c.relowner)) AS acl,
           json_build_array(d.oid,d.xmin,d.datdba,n.oid,n.xmin,n.nspowner,
                            c.oid,c.xmin,c.relowner,c.relfilenode,manager.oid,manager.xmin)::text AS revision
    FROM pg_roles r
    JOIN pg_database d ON d.datname=current_database() AND NOT d.datistemplate
    JOIN pg_namespace n ON n.nspname=$2
    JOIN pg_class c ON c.relnamespace=n.oid AND c.relname=$3
    JOIN pg_authid manager ON manager.rolname=current_user
    WHERE r.oid=$1::text::oid AND current_user=session_user
      AND current_setting('transaction_read_only')='on'
      AND current_setting('server_version_num')::int >= 170000
      AND c.relkind='r' AND c.relpersistence='p' AND NOT c.relrowsecurity
      AND (manager.rolsuper OR manager.oid=c.relowner)
      AND has_table_privilege(manager.oid,c.oid,$4::text||' WITH GRANT OPTION')
      AND NOT EXISTS(SELECT FROM pg_inherits i WHERE c.oid IN(i.inhrelid,i.inhparent))
      AND NOT EXISTS(SELECT FROM pg_attribute a WHERE a.attrelid=c.oid AND a.attacl IS NOT NULL)
      AND coalesce(cardinality(c.relacl),0)<=256
)
SELECT ARRAY(SELECT privilege_type FROM aclexplode(t.acl) WHERE grantee=t.subject ORDER BY 1),
       ARRAY(SELECT privilege_type FROM aclexplode(t.acl) WHERE grantee=0 ORDER BY 1),
       array_remove(ARRAY[
           CASE WHEN NOT t.login THEN 'Login is disabled' END,
           CASE WHEN NOT has_database_privilege(t.subject,t.db,'CONNECT') THEN 'Database CONNECT is missing' END,
           CASE WHEN NOT has_schema_privilege(t.subject,t.ns,'USAGE') THEN 'Schema USAGE is missing' END
       ],NULL), t.revision
FROM target t
WHERE NOT EXISTS(SELECT FROM aclexplode(t.acl) g WHERE g.grantee=t.subject
                 AND (g.is_grantable OR g.grantor<>t.owner))
