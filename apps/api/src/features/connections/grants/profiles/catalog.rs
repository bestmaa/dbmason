mod entries;
pub(super) mod load;
use super::{Arc, Connection, Error, Profile, Reference, Result, Store, Value, json, plan, storage};
pub async fn list(store: &Arc<Store>, token: &str, key: Reference) -> Result<Value> {
    store
        .authorized(token, move |db, actor| {
            if !actor.manage {
                return Err(Error::Forbidden);
            }
            let engine = storage::load(db, &key)?.profile.engine;
            let mut rows = load::rows(db, &engine)?;
            let truncated = rows.len() > 67;
            rows.truncate(67);
            Ok(json!({"engine":engine,"version":1,"profiles":rows,"truncated":truncated}))
        })
        .await
}
