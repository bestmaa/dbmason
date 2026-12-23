use super::{Arc, Request, Result, Store, Value, json, review};
use crate::shared::identity::{Event, Reason};
pub async fn run(store: &Arc<Store>, token: &str, r: Request) -> Result<Value> {
    let key = json!([r.connection.id, r.database, r.create]).to_string();
    let action = if r.create.is_some() { "database.createSchema" } else { "database.schemas" };
    let mut event = Event::new(action, &key, "postgresql")?;
    if let Some(proof) = &r.confirm {
        event.link(proof);
    }
    let mut event = event.start(store, token, Some(r.connection.id.clone())).await?;
    let result = review::execute(store, token, &r).await;
    let mut reason = Reason::from_result(&result);
    if let Ok(data) = &result {
        if let Some(proof) = data["proof"].as_str() {
            event.link(proof);
            reason = Reason::Preview;
        } else if r.create.is_some() {
            reason = Reason::Verified;
        }
    } else if r.confirm.is_some() && matches!(reason, Reason::Remote | Reason::Timeout) {
        reason = Reason::Uncertain;
    }
    event.finish(store, reason).await?;
    result
}
