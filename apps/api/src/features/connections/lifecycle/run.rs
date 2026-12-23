mod dispatch;
mod load;
use super::{Arc, Context, Error, Request, Result, Store, Value, audit, network, storage};
use crate::shared::identity::Event;
pub(super) use load::recheck;
pub async fn execute(store: &Arc<Store>, token: &str, request: Request) -> Result<Value> {
    let stage = audit::Stage::default();
    let action = format!("lifecycle.{:?}", request.change.kind);
    let target = super::json!([request.connection.id, request.change.name, request.change.host]).to_string();
    let mut event = Event::new(action, &target, "unknown")?;
    if let Some(proof) = &request.confirm {
        event.link(proof);
    }
    let mut event = event.start(store, token, Some(request.connection.id.clone())).await?;
    let result = async {
        let (engine, secret) = load::open(store, token, &request).await?;
        request.change.validate(&engine)?;
        let ip = network::resolve(&secret.target.host, secret.target.port).await?;
        let ctx = Context { store, request: &request, ip, token, secret: &secret, stage: &stage };
        dispatch::remote(&engine, &ctx).await
    }
    .await;
    let reason = stage.reason(&mut event, &result);
    event.finish(store, reason).await?;
    let value = result?;
    recheck(store, token, &request).await?;
    Ok(value)
}
