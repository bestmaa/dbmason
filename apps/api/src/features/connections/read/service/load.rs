use super::super::{Arc, Error, Request, Result, Secret, Store, storage};
pub async fn open(store: &Arc<Store>, token: &str, r: &Request, engine: &str) -> Result<Secret> {
    let reference = r.connection.clone();
    let (actual, admin) = store
        .authorized(token, move |db, actor| {
            if !actor.catalog {
                return Err(Error::Forbidden);
            }
            let record = storage::load(db, &reference)?;
            let admin = record.open()?;
            Ok((record.profile.engine, admin))
        })
        .await?;
    if actual != engine || admin.target.username == r.user {
        return Err(Error::Forbidden);
    }
    Ok(admin)
}
