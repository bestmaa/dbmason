use super::super::Secret;
use super::{Arc, Error, Request, Result, Store, storage};
pub async fn open(store: &Arc<Store>, token: &str, request: &Request) -> Result<(String, Secret)> {
    let reference = request.connection.clone();
    store
        .authorized(token, move |db, actor| {
            if !actor.manage {
                return Err(Error::Forbidden);
            }
            let record = storage::load(db, &reference)?;
            let secret = record.open()?;
            Ok((record.profile.engine, secret))
        })
        .await
}
pub async fn recheck(store: &Arc<Store>, token: &str, request: &Request) -> Result<()> {
    let reference = request.connection.clone();
    store
        .authorized(token, move |db, actor| {
            if !actor.manage {
                return Err(Error::Forbidden);
            }
            storage::load(db, &reference)?;
            Ok(())
        })
        .await
}
