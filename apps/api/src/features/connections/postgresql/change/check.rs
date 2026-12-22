mod privileges;
pub use privileges::inspect;
mod dependencies;
mod names;
use super::{Db, Error, Result, query_as};
pub use dependencies::list;
pub use names::valid_database;
pub type State = (String, bool, bool, String);
pub async fn role(db: &mut Db, name: &str) -> Result<Option<State>> {
    names::role(name)?;
    let state = query_as(
        "SELECT r.oid::text,r.rolcanlogin,
 (r.rolsuper OR r.rolcreatedb OR r.rolcreaterole OR r.rolreplication OR r.rolbypassrls
 OR r.rolname IN(current_user,session_user) OR r.oid<16384
 OR EXISTS(SELECT FROM pg_auth_members m WHERE r.oid IN(m.member,m.roleid))
 OR EXISTS(SELECT FROM pg_database d,aclexplode(d.datacl) a WHERE a.grantee=r.oid AND a.is_grantable)
 OR EXISTS(SELECT FROM pg_shdepend s WHERE s.refclassid='pg_authid'::regclass AND s.refobjid=r.oid
 AND (s.deptype='o' OR s.classid NOT IN (
 'pg_database'::regclass,'pg_class'::regclass,'pg_namespace'::regclass,'pg_default_acl'::regclass)))),
 r.xmin::text FROM pg_authid r WHERE r.rolname=$1",
    )
    .bind(name)
    .fetch_optional(db)
    .await?;
    Ok(state)
}
