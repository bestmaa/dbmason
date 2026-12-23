WITH RECURSIVE subject AS MATERIALIZED (
    SELECT oid, rolcanlogin, rolcreatedb, rolsuper
    FROM pg_roles
    WHERE rolname = $1 AND current_database() = $2
      AND current_user = $6 AND session_user = $6
      AND current_setting('server_version_num')::int >= 170000
      AND current_setting('transaction_read_only') = 'on'
), memberships(id) AS (
    SELECT oid FROM subject
    UNION
    SELECT m.roleid FROM memberships r JOIN pg_auth_members m ON m.member = r.id
), candidates AS MATERIALIZED (
    SELECT id FROM memberships LIMIT 65
), namespace AS (
    SELECT oid, nspowner, nspacl FROM pg_namespace WHERE nspname = $3
), objects(scope, id, owner_id, acl, actions) AS MATERIALIZED (
    SELECT 'database', oid, datdba, coalesce(datacl, acldefault('d', datdba)),
           ARRAY['CONNECT', 'CREATE']
    FROM pg_database WHERE datname = current_database() AND NOT datistemplate
    UNION ALL
    SELECT 'schema', oid, nspowner, coalesce(nspacl, acldefault('n', nspowner)),
           ARRAY['USAGE', 'CREATE']
    FROM namespace
    UNION ALL
    SELECT 'relation', c.oid, c.relowner, coalesce(c.relacl, acldefault('r', c.relowner)),
           ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER','MAINTAIN']
    FROM pg_class c JOIN namespace n ON n.oid = c.relnamespace
    WHERE c.relname = $4 AND c.relkind IN ('r','p','v','m','f')
    UNION ALL
    SELECT 'sequence', c.oid, c.relowner, coalesce(c.relacl, acldefault('s', c.relowner)),
           ARRAY['USAGE','SELECT','UPDATE']
    FROM pg_class c JOIN namespace n ON n.oid = c.relnamespace
    WHERE c.relname = $5 AND c.relkind = 'S'
), coverage AS MATERIALIZED (
    SELECT CASE
        WHEN NOT EXISTS (SELECT FROM subject) THEN 'unavailable'
        WHEN (SELECT count(*) FROM candidates) > 64
          OR EXISTS (SELECT FROM objects WHERE cardinality(acl) > 256) THEN 'limit'
        WHEN (SELECT count(*) FROM objects) < 2 + ($4 <> '')::int + ($5 <> '')::int THEN 'partial'
        ELSE 'complete' END AS status
), roles AS MATERIALIZED (
    SELECT s.oid AS principal, s.oid AS actor FROM subject s
    UNION ALL
    SELECT s.oid, c.id FROM subject s CROSS JOIN candidates c
    WHERE s.oid <> c.id AND pg_has_role(s.oid, c.id, 'SET')
), checks AS MATERIALIZED (
    SELECT r.principal, r.actor, o.scope, a.privilege, opt.delegation,
           CASE o.scope
             WHEN 'database' THEN has_database_privilege(r.actor, o.id, test.name)
             WHEN 'schema' THEN has_schema_privilege(r.actor, o.id, test.name)
             WHEN 'relation' THEN has_table_privilege(r.actor, o.id, test.name)
             WHEN 'sequence' THEN has_sequence_privilege(r.actor, o.id, test.name)
           END AS allowed
    FROM objects o CROSS JOIN roles r
    CROSS JOIN LATERAL unnest(o.actions) a(privilege)
    CROSS JOIN (VALUES (false),(true)) opt(delegation)
    CROSS JOIN LATERAL (SELECT a.privilege ||
        CASE WHEN opt.delegation THEN ' WITH GRANT OPTION' ELSE '' END AS name) test
    WHERE (SELECT status FROM coverage) IN ('complete','partial')
), evaluated AS (
    SELECT scope, privilege,
       bool_or(allowed) FILTER (WHERE actor = principal AND NOT delegation) AS effective,
       bool_or(allowed) FILTER (WHERE actor = principal AND delegation) AS grantable,
       coalesce(bool_or(allowed) FILTER (WHERE actor <> principal AND NOT delegation),false) AS switched,
       coalesce(bool_or(allowed) FILTER (WHERE actor <> principal AND delegation),false) AS switched_grant
    FROM checks GROUP BY scope, privilege
), evidence AS (
    SELECT e.scope, e.privilege, e.effective, e.grantable,
        CASE WHEN o.owner_id = s.oid THEN 'owner'
             WHEN NOT s.rolsuper AND pg_has_role(s.oid, o.owner_id, 'USAGE') THEN 'inherited'
             WHEN EXISTS (SELECT FROM roles r WHERE r.actor <> s.oid
                          AND pg_has_role(r.actor, o.owner_id, 'USAGE')) THEN 'switch'
             ELSE 'none' END AS ownership,
        array_remove(ARRAY[
            CASE WHEN s.rolsuper THEN 'Superuser' END,
            CASE WHEN grants.direct THEN 'Direct' END,
            CASE WHEN grants.delegable THEN 'Direct grant option' END,
            CASE WHEN grants.owner_acl THEN 'Owner ACL' END,
            CASE WHEN grants.everyone THEN 'PUBLIC' END,
            CASE WHEN grants.inherited THEN 'Inherited' END,
            CASE WHEN e.switched AND NOT e.effective THEN 'SET ROLE only' END,
            CASE WHEN e.switched_grant AND NOT e.grantable THEN 'Grant after SET ROLE' END
        ], NULL) AS sources
    FROM evaluated e JOIN objects o USING (scope) CROSS JOIN subject s
    CROSS JOIN LATERAL (
        SELECT bool_or(g.grantee = s.oid AND g.grantee <> o.owner_id) AS direct,
               bool_or(g.grantee = s.oid AND g.grantee = o.owner_id) AS owner_acl,
               bool_or(g.grantee = s.oid AND g.is_grantable) AS delegable,
               bool_or(g.grantee = 0) AS everyone,
               bool_or(CASE WHEN g.grantee NOT IN (0,s.oid) AND NOT s.rolsuper
                   THEN pg_has_role(s.oid, g.grantee, 'USAGE') ELSE false END) AS inherited
        FROM aclexplode(o.acl) g WHERE g.privilege_type = e.privilege
    ) grants
), rows AS (
    SELECT * FROM evidence
    UNION ALL
    SELECT 'cluster', a.label, a.enabled, NULL, 'none', ARRAY['Role attribute']
    FROM subject s CROSS JOIN LATERAL
        (VALUES ('LOGIN',s.rolcanlogin),('CREATEDB',s.rolcreatedb)) a(label,enabled)
)
SELECT json_build_object('status',status,'rights',
    CASE WHEN status IN ('limit','unavailable') THEN '[]'::json
         ELSE (SELECT json_agg(rows ORDER BY scope, privilege) FROM rows) END
)::text FROM coverage
