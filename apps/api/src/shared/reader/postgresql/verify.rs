use super::Db;
use sqlx::query_scalar;
const SAFE: &str = "SELECT EXISTS(SELECT FROM pg_roles r JOIN pg_database d ON d.datname=current_database()
 WHERE r.rolname=$1 AND d.datname=$2 AND (NOT $3 OR (current_user=r.rolname AND session_user=r.rolname))
 AND r.oid>=16384 AND r.rolcanlogin AND NOT (r.rolsuper OR r.rolcreatedb OR r.rolcreaterole
 OR r.rolreplication OR r.rolbypassrls OR d.datdba=r.oid OR d.datistemplate)
 AND current_setting('row_security')='on' AND current_setting('transaction_read_only')='on'
 AND NOT EXISTS(SELECT FROM pg_auth_members WHERE member=r.oid)
 AND NOT EXISTS(SELECT FROM pg_class c JOIN pg_namespace n ON c.relnamespace=n.oid
 WHERE c.relowner=r.oid AND left(n.nspname,3)<>'pg_' AND n.nspname<>'information_schema')
 AND NOT EXISTS(SELECT FROM pg_namespace n WHERE n.nspowner=r.oid)
 AND NOT EXISTS(SELECT FROM pg_database db,aclexplode(db.datacl) a WHERE a.grantee=r.oid AND a.is_grantable)
 AND NOT EXISTS(SELECT FROM pg_attribute x,aclexplode(x.attacl) a
 WHERE x.attacl IS NOT NULL AND a.grantee=r.oid AND a.is_grantable)
 AND NOT EXISTS(SELECT FROM pg_class c,aclexplode(c.relacl) a WHERE a.grantee=r.oid AND a.is_grantable))";
pub async fn check(db: &mut Db, user: &str, database: &str, reader: bool) -> sqlx::Result<()> {
    let safe: bool = query_scalar(SAFE).bind(user).bind(database).bind(reader).fetch_one(db).await?;
    if !safe {
        return Err(sqlx::Error::RowNotFound);
    }
    Ok(())
}
