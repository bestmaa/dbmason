mod limit;
mod load;
use super::super::{
    Arc, Error, Result, Store, Value, model::Privileges, mysql, network, postgresql, storage,
};
pub async fn run(store: &Arc<Store>, token: &str, req: Privileges) -> Result<Value> {
    let secret = load::open(store, token, &req).await?;
    if !req.valid() {
        return Err(Error::Invalid);
    }
    let _permit = limit::enter(matches!(req, Privileges::Mysql(_))).await?;
    let ip = network::resolve(&secret.target.host, secret.target.port).await?;
    let report = match &req {
        Privileges::Postgres(r) => postgresql::privileges::inspect(ip, &secret, r).await,
        Privileges::Mysql(r) => mysql::privileges::inspect(ip, &secret, r).await,
    };
    store
        .authorized(token, move |db, actor| {
            actor.manage.then_some(()).ok_or(Error::Forbidden)?;
            storage::load(db, req.reference())?;
            Ok(report)
        })
        .await
}
