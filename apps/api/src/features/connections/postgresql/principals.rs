pub const STANDARD: &str = "SELECT rolname::text FROM pg_catalog.pg_roles AS r
 WHERE rolcanlogin AND NOT rolsuper AND NOT rolcreatedb AND NOT rolcreaterole
 AND NOT rolreplication AND NOT rolbypassrls AND rolname<>current_user
 AND (rolvaliduntil IS NULL OR rolvaliduntil>now())
 AND NOT EXISTS (SELECT 1 FROM pg_catalog.pg_auth_members WHERE member=r.oid)
 ORDER BY rolname LIMIT 200";
