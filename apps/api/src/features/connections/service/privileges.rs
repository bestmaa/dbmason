mod decision;
mod limit;
pub use limit::enter as inspection;
mod load;
pub mod matrix;
use super::super::{
    Arc, Error, Result, Store, Value, json,
    model::{Privileges, check::Operation},
    mysql, network, postgresql, storage,
};
pub async fn run(store: &Arc<Store>, token: &str, req: Privileges, op: Option<Operation>) -> Result<Value> {
    let access = if op.is_some() { load::Access::Single } else { load::Access::Full };
    let secret = load::open(store, token, &req, access).await?;
    if !req.valid() || op.is_some_and(|o| !o.supports(&req)) {
        return Err(Error::Invalid);
    }
    let _permit = limit::enter(matches!(req, Privileges::Mysql(_))).await?;
    let ip = network::resolve(&secret.target.host, secret.target.port).await?;
    let report = matrix::scan::one(ip, &secret, &req).await;
    store
        .authorized(token, move |db, actor| {
            (actor.manage || (op.is_some() && actor.catalog)).then_some(()).ok_or(Error::Forbidden)?;
            storage::load(db, req.reference())?;
            Ok(decision::project(&req, op, report, actor.manage))
        })
        .await
}
