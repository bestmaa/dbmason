use super::{Arc, Error, Request, Result, Store, Value, audit};
pub async fn run(store: &Arc<Store>, token: &str, r: Request) -> Result<Value> {
    if r.confirm.is_none() {
        return audit::execute(store, token, r).await;
    }
    let (store, token) = (store.clone(), token.to_owned());
    tokio::spawn(async move { audit::execute(&store, &token, r).await }).await.map_err(|_| Error::Store)?
}
