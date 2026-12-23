mod target;
use super::{Arc, Command, Reference, Result, Store, Value, service};
use crate::shared::identity::{Event, Reason};
pub async fn execute(store: &Arc<Store>, token: &str, command: Command) -> Result<Value> {
    let Some((action, id, engine)) = target::classify(&command)? else {
        return service::dispatch(store, token, command).await;
    };
    let event = Event::new(action, id.map_or(action, |r| &r.id), engine)?;
    let mut event = event.start(store, token, id.map(|r| r.id.clone())).await?;
    let result = service::dispatch(store, token, command).await;
    if let Some(id) = result.as_ref().ok().and_then(|d| d["connection"]["id"].as_str()) {
        event.saved(id);
    }
    event.finish(store, Reason::from_result(&result)).await?;
    result
}
