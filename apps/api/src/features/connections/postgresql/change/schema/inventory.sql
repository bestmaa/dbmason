WITH selected AS (
    SELECT n.oid,n.nspname,n.nspowner,coalesce(n.nspacl,acldefault('n',n.nspowner)) AS acl
    FROM pg_namespace n
    WHERE ($1::text IS NULL OR n.nspname::text=$1)
      AND ($2::text IS NULL OR n.nspname::text COLLATE "C">$2)
      AND left(lower(n.nspname::text),3)<>'pg_' AND lower(n.nspname::text)<>'information_schema'
    ORDER BY n.nspname COLLATE "C" LIMIT 26
)
SELECT json_build_object(
    'name',s.nspname,'owner',pg_get_userbyid(s.nspowner),
    'usage',has_schema_privilege(current_user,s.oid,'USAGE'),
    'create',has_schema_privilege(current_user,s.oid,'CREATE'),
    'acl',CASE WHEN cardinality(s.acl)<=32 THEN coalesce((
        SELECT json_agg(json_build_object(
            'role',CASE WHEN p.grantee<>0 THEN pg_get_userbyid(p.grantee) END,
            'privilege',p.privilege_type,'grantable',p.is_grantable,
            'grantor',pg_get_userbyid(p.grantor)) ORDER BY p.grantee,p.privilege_type,p.grantor)
        FROM aclexplode(s.acl) p
    ),'[]'::json) END
)::text FROM selected s ORDER BY s.nspname COLLATE "C"
