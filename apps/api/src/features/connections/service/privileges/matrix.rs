mod profile;
mod row;
pub(super) mod scan;
use super::super::super::{Secret, model::matrix::Request};
use super::{
    Arc, Operation, Privileges, Result, Store, Value, decision, json, limit, load, mysql, network,
    postgresql, storage,
};
pub async fn run(store: &Arc<Store>, token: &str, request: Request) -> Result<Value> {
    request.validate()?;
    let first = request.first()?;
    let secret = load::open(store, token, first, load::Access::Matrix).await?;
    let _permit = limit::enter(first.engine() == "mysql").await?;
    let ip = network::resolve(&secret.target.host, secret.target.port).await?;
    let rows = scan::all(ip, &secret, &request.targets).await;
    store
        .authorized(token, move |db, _| {
            storage::load(db, request.first()?.reference())?;
            Ok(json!({"rows":rows}))
        })
        .await
}
