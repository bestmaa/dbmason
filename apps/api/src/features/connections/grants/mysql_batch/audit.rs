mod step;
use super::{Arc, Context, Error, Request, Result, Store, Value, json, review};
use crate::shared::identity::{Event, Reason};
pub async fn execute(store: &Arc<Store>, token: &str, r: Request) -> Result<Value> {
    let key = json!([r.connection.id, r.database, r.user, r.host, r.profile, r.steps]).to_string();
    let mut event = Event::new("permissions.mysql", &key, "mysql")?;
    if let Some(proof) = &r.confirm {
        event.link(proof);
    }
    let mut event = event.start(store, token, Some(r.connection.id.clone())).await?;
    let result = review::execute(store, token, &r).await;
    let mut reason = Reason::from_result(&result);
    if let Ok(data) = &result {
        if let Some(proof) = data["proof"].as_str() {
            event.link(proof);
        }
        reason = match data["status"].as_str() {
            Some("preview" | "noop") => Reason::Preview,
            Some("verified") => Reason::Verified,
            Some("partial") => Reason::Partial,
            _ => Reason::Uncertain,
        };
    }
    event.finish(store, reason).await?;
    result
}
