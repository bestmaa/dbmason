mod bind;
use super::{Arc, Request, Result, Store, Value, authorize, inspect, json, lifecycle, network, response};
use crate::shared::identity::{Event, Reason};
pub async fn run(store: &Arc<Store>, token: &str, request: Request) -> Result<Value> {
    let key = json!([request.connection.id, request.change]).to_string();
    let mut event = Event::new("inventory.grantPlan", &key, "unknown")?;
    if let Some(proof) = request.confirm.as_deref() {
        event.link(proof);
    }
    let mut event = event.start(store, token, Some(request.connection.id.clone())).await?;
    let result = bind::verify(store, token, &request).await;
    let mut reason = Reason::from_result(&result);
    if let Some(proof) = result.as_ref().ok().and_then(|data| data["proof"].as_str()) {
        event.link(proof);
        reason = Reason::Preview;
    }
    event.finish(store, reason).await?;
    result
}
