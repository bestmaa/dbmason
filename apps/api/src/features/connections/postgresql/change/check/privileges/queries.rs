pub const DATABASES: &str = "SELECT DISTINCT d.datname::text FROM pg_shdepend s
 JOIN pg_database d ON d.oid=s.dbid
 WHERE s.refclassid='pg_authid'::regclass AND s.refobjid=$1::text::oid LIMIT 13";
pub const GRANTABLE: &str = "SELECT EXISTS(SELECT FROM (
 SELECT relacl AS acl FROM pg_class WHERE relacl IS NOT NULL
 UNION ALL SELECT attacl FROM pg_attribute WHERE attacl IS NOT NULL
 UNION ALL SELECT nspacl FROM pg_namespace WHERE nspacl IS NOT NULL
 UNION ALL SELECT defaclacl FROM pg_default_acl WHERE defaclacl IS NOT NULL
 ) perms,aclexplode(perms.acl) a WHERE a.grantee=$1::text::oid AND a.is_grantable)";
