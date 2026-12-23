use super::{Change, Db, Error, Result, query_as};
pub type State = (String, String, i64);
const LOOKUP: &str = include_str!("check.sql");
pub async fn account(db: &mut Db, c: &Change) -> Result<Option<State>> {
    lookup(db, &c.name, c.host.as_deref()).await
}
pub async fn lookup(db: &mut Db, name: &str, host: Option<&str>) -> Result<Option<State>> {
    let roles: i64 =
        sqlx::query_scalar("SELECT CAST(@@global.mandatory_roles='' AS SIGNED)").fetch_one(&mut *db).await?;
    let user = name.to_ascii_lowercase();
    if roles != 1 || user == "root" || user.starts_with("mysql.") {
        return Err(Error::Forbidden);
    }
    let row = query_as(LOOKUP).bind(name).bind(host).fetch_optional(db).await?;
    Ok(row)
}
