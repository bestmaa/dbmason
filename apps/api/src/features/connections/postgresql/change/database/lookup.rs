use super::{Db, Result, query_scalar};
pub async fn owner(db: &mut Db, name: &str) -> Result<Option<String>> {
    Ok(query_scalar("SELECT pg_get_userbyid(datdba)::text FROM pg_database WHERE datname=$1")
        .bind(name)
        .fetch_optional(db)
        .await?)
}
use super::{Error, check};
pub async fn available(db: &mut Db, name: &str) -> Result<()> {
    if !check::valid_database(name) {
        return Err(Error::Forbidden);
    }
    if owner(db, name).await?.is_some() {
        return Err(Error::Conflict);
    }
    Ok(())
}
