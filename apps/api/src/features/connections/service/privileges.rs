mod limit;
use super::super::{Arc, Error, Result, Store, Value, model::Privileges, network, postgresql, storage};
pub async fn run(store: &Arc<Store>, token: &str, req: Privileges) -> Result<Value> {
    let reference = req.connection.clone();
    let secret = store
        .authorized(token, move |db, actor| {
            actor.manage.then_some(()).ok_or(Error::Forbidden)?;
            let row = storage::load(db, &reference)?;
            if row.profile.engine != "postgresql" {
                return Err(Error::Invalid);
            }
            row.open()
        })
        .await?;
    if !req.valid() {
        return Err(Error::Invalid);
    }
    let _permit = limit::enter().await?;
    let ip = network::resolve(&secret.target.host, secret.target.port).await?;
    let report = postgresql::privileges::inspect(ip, &secret, &req).await;
    store
        .authorized(token, move |db, actor| {
            actor.manage.then_some(()).ok_or(Error::Forbidden)?;
            storage::load(db, &req.connection)?;
            Ok(report)
        })
        .await
}
