mod session;
pub use session::check;
mod allow;
use super::Db;
use futures_util::TryStreamExt;
use sqlx::Executor;
use sqlx::{AssertSqlSafe, Row, query_as};
pub async fn inspect(db: &mut Db, user: &str, host: &str, admin: bool) -> sqlx::Result<()> {
    let mut sql = String::from("SHOW GRANTS");
    if admin {
        sql.push_str(&format!(" FOR '{}'@'{}'", user.replace('\'', "''"), host.replace('\'', "''")));
    }
    let mut grants = db.fetch(AssertSqlSafe(sql));
    let mut count = 0;
    while let Some(row) = grants.try_next().await? {
        let text: String = row.try_get(0)?;
        count += 1;
        if count > 500 || !allow::direct(&text, user, host) {
            return Err(sqlx::Error::RowNotFound);
        }
    }
    if count == 0 {
        return Err(sqlx::Error::RowNotFound);
    }
    Ok(())
}
