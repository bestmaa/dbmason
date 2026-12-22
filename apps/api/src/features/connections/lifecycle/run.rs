mod dispatch;
mod load;
use super::{Arc, Context, Error, Request, Result, Store, Value, audit, network, storage};
pub async fn execute(store: &Arc<Store>, token: &str, request: Request) -> Result<Value> {
    let (engine, secret) = load::open(store, token, &request).await?;
    request.change.validate(&engine)?;
    let ip = network::resolve(&secret.target.host, secret.target.port).await?;
    let ctx = Context { store, request: &request, ip, token, secret: &secret };
    let mut bytes = [0; 16];
    getrandom::fill(&mut bytes).map_err(|_| Error::Store)?;
    let id = hex::encode(bytes);
    if request.confirm.is_some() {
        audit::write(&ctx, &id, "requested").await?
    }
    let result = dispatch::remote(&engine, &ctx).await;
    if request.confirm.is_some() {
        let success = result.as_ref().is_ok_and(|v| v["status"] == "verified");
        audit::write(&ctx, &id, if success { "succeeded" } else { "failed" }).await?;
    }
    result
}
