use super::{Arc, Error, Reference, Result, Secret, Store, storage};
pub struct Session {
    pub engine: String,
    pub secret: Secret,
    pub actor: (i64, Vec<String>),
}
pub async fn load(store: &Arc<Store>, token: &str, reference: &Reference) -> Result<Session> {
    let key = reference.clone();
    store
        .authorized(token, move |db, actor| {
            if !actor.manage {
                return Err(Error::Forbidden);
            }
            let record = storage::load(db, &key)?;
            let secret = record.open()?;
            Ok(Session { engine: record.profile.engine, secret, actor: (actor.id, actor.roles.clone()) })
        })
        .await
}
