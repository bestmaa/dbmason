use super::Command::*;
use super::{Arc, Command, Result, Store, Value, service};
use crate::shared::identity::{Event, Reason};
pub async fn execute(store: &Arc<Store>, token: &str, command: Command) -> Result<Value> {
    let (action, id, engine) = match &command {
        Schemas(_) | MysqlGrants(_) | PostgresGrants(_) | Lifecycle(_) | GrantPlan(_) => {
            return service::dispatch(store, token, command).await;
        }
        Privileges(r) => ("inventory.privileges", Some(r.reference()), r.engine()),
        Matrix(r) => ("inventory.matrix", Some(r.first()?.reference()), r.first()?.engine()),
        CheckAction(r) => ("inventory.checkAction", Some(r.target.reference()), r.target.engine()),
        Profiles(r) => ("permissions.profiles", Some(r), "control"),
        List => ("connections.list", None, "control"),
        Save(edit) => ("connections.save", edit.previous.as_ref(), edit.profile.engine.as_str()),
        Remove(r) => ("connections.remove", Some(r), "unknown"),
        Activity(r) => ("connections.activity", Some(r), "unknown"),
        Check(r) => ("connections.check", Some(r), "unknown"),
        Principals(r) => ("connections.principals", Some(r), "unknown"),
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
