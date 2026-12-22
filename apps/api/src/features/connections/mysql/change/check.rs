use super::{Change, Db, Error, Result, query_as};
pub type State = (String, String, i64);
const LOOKUP: &str = "SELECT CAST(u.account_locked AS CHAR),SHA2(u.authentication_string,256),
 CAST((CONCAT(u.User,'@',u.Host)=CURRENT_USER() OR @@global.mandatory_roles<>''
 OR u.plugin<>'caching_sha2_password'
 OR EXISTS(SELECT 1 FROM mysql.role_edges e WHERE (e.TO_USER=u.User AND e.TO_HOST=u.Host)
 OR (e.FROM_USER=u.User AND e.FROM_HOST=u.Host))
 OR EXISTS(SELECT 1 FROM mysql.proxies_priv p WHERE (p.User=u.User AND p.Host=u.Host)
 OR (p.Proxied_user=u.User AND p.Proxied_host=u.Host))
 OR EXISTS(SELECT 1 FROM mysql.global_grants g WHERE g.User=u.User AND g.Host=u.Host)
 OR EXISTS(SELECT 1 FROM information_schema.USER_PRIVILEGES p WHERE
 p.GRANTEE=CONCAT(QUOTE(u.User),'@',QUOTE(u.Host)) AND p.PRIVILEGE_TYPE<>'USAGE')
 OR EXISTS(SELECT 1 FROM mysql.db d WHERE d.User=u.User AND d.Host=u.Host AND d.Grant_priv='Y')
 OR EXISTS(SELECT 1 FROM mysql.tables_priv t WHERE t.User=u.User AND t.Host=u.Host AND FIND_IN_SET('Grant',t.Table_priv))
 OR EXISTS(SELECT 1 FROM mysql.procs_priv p WHERE p.User=u.User AND p.Host=u.Host AND FIND_IN_SET('Grant',p.Proc_priv)))
 AS SIGNED) FROM mysql.user u WHERE BINARY u.User=BINARY ? AND BINARY u.Host=BINARY ?";
pub async fn account(db: &mut Db, c: &Change) -> Result<Option<State>> {
    let roles: i64 =
        sqlx::query_scalar("SELECT CAST(@@global.mandatory_roles='' AS SIGNED)").fetch_one(&mut *db).await?;
    let user = c.name.to_ascii_lowercase();
    if roles != 1 || user == "root" || user.starts_with("mysql.") {
        return Err(Error::Forbidden);
    }
    let row = query_as(LOOKUP).bind(&c.name).bind(&c.host).fetch_optional(db).await?;
    Ok(row)
}
