use super::{Db, inspect, query_as};
pub async fn check(db: &mut Db, user: &str, host: &str, schema: &str) -> sqlx::Result<()> {
    let (actual, name, roles): (String, String, String) =
        query_as("SELECT CURRENT_USER(),DATABASE(),CURRENT_ROLE()").fetch_one(&mut *db).await?;
    if actual != format!("{user}@{host}") || name != schema || roles != "NONE" {
        return Err(sqlx::Error::RowNotFound);
    }
    inspect(db, user, host, false).await
}
