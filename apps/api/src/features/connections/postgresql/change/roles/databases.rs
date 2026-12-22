use super::{Change, Db, Error, Result, check};
pub async fn inspect(db: &mut Db, c: &Change) -> Result<Vec<String>> {
    let mut ids = vec![];
    for name in &c.connect {
        if !check::valid_database(name) {
            return Err(Error::Forbidden);
        }
        let id: String = sqlx::query_scalar(
            "SELECT oid::text FROM pg_database
 WHERE datname=$1 AND NOT datistemplate AND datallowconn",
        )
        .bind(name)
        .fetch_optional(&mut *db)
        .await?
        .ok_or(Error::Conflict)?;
        if ids.contains(&id) {
            return Err(Error::Invalid);
        }
        ids.push(id);
    }
    Ok(ids)
}
