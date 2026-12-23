SELECT o.oid::text,
       json_build_array(d.oid,d.xmin,d.datdba,m.oid,m.rolsuper,o.oid,o.rolcanlogin,
                        has_database_privilege(o.oid,d.oid,'CREATE'))::text,
       has_database_privilege(o.oid,d.oid,'CREATE'),o.rolcanlogin
FROM pg_database d
JOIN pg_roles m ON m.rolname=current_user
JOIN pg_roles o ON o.rolname::text=$1
WHERE d.datname=current_database() AND NOT d.datistemplate
  AND current_user=session_user AND current_setting('server_version_num')::int>=170000
  AND has_database_privilege(m.oid,d.oid,'CREATE') AND pg_has_role(m.oid,o.oid,'SET')
  AND o.oid>=16384 AND left(lower(o.rolname::text),3)<>'pg_'
  AND lower(o.rolname::text) NOT IN ('public','postgres','current_user','session_user','current_role')
  AND NOT EXISTS(SELECT FROM pg_roles privileged
      WHERE ((privileged.oid<16384 AND privileged.rolname<>'pg_database_owner') OR privileged.rolsuper OR privileged.rolcreatedb
         OR privileged.rolcreaterole OR privileged.rolreplication OR privileged.rolbypassrls)
        AND pg_has_role(o.oid,privileged.oid,'MEMBER'))
  AND NOT EXISTS(SELECT FROM pg_default_acl a WHERE a.defaclrole=o.oid AND a.defaclobjtype='n')
