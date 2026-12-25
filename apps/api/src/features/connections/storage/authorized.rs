use super::super::{Arc, Result, Store, Value};
pub async fn authorized_list(store: &Arc<Store>, token: &str) -> Result<Value> {
    store.authorized(token, |db, actor| super::list(db, actor.manage, actor.catalog)).await
}
