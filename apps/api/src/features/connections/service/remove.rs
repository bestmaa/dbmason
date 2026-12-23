use super::super::Reference;
use super::{Arc, Error, Result, Store, Value, json, storage};
pub async fn run(store: &Arc<Store>, token: &str, reference: Reference) -> Result<Value> {
    store
        .authorized(token, move |db, actor| {
            actor.manage.then_some(()).ok_or(Error::Forbidden)?;
            storage::remove(db, &reference)?;
            Ok(json!({"deleted":true,"remoteServerChanged":false}))
        })
        .await
}
