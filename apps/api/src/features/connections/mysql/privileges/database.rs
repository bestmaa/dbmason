mod pattern;
use super::{Db, Mysql, Value, json, query_as};
pub use pattern::matches;
const SQL: &str = include_str!("database.sql");
pub async fn read(db: &mut Db, r: &Mysql) -> sqlx::Result<Value> {
    let grants: Vec<(String, String, i64, i64)> =
        query_as(SQL).bind(&r.user).bind(&r.host).fetch_all(db).await?;
    if grants.len() > 256 {
        return Err(sqlx::Error::RowNotFound);
    }
    let mut rights = String::new();
    let mut wildcard = false;
    let mut grant = false;
    for (name, list, option, literal) in grants {
        if let Some(broad) = pattern::matches(&name, &r.database, literal == 1) {
            if broad || !rights.is_empty() {
                wildcard = true;
            }
            rights = list;
            grant = option == 1;
        }
    }
    if wildcard {
        rights.clear();
        grant = false;
    }
    Ok(json!({"privileges":rights,"wildcard":wildcard,"grantable":grant}))
}
