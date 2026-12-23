use super::{Change, Db, Error, Result};
use crate::features::connections::mysql::change::check as account;
const SQL: &str = include_str!("inspect.sql");
pub async fn check(db: &mut Db, c: &Change) -> Result<String> {
    let account = account::lookup(db, &c.user, c.host.as_deref()).await?.ok_or(Error::Forbidden)?;
    if account.2 != 0 {
        return Err(Error::Forbidden);
    }
    let object: String = sqlx::query_scalar(SQL)
        .bind(&c.user)
        .bind(&c.host)
        .bind(&c.database)
        .bind(&c.table)
        .bind(c.right.name())
        .fetch_optional(db)
        .await?
        .ok_or(Error::Forbidden)?;
    let version = serde_json::json!([account, object]);
    Ok(hex::encode(openssl::sha::sha256(version.to_string().as_bytes())))
}
