use super::{Arc, Command, Result, Store, Value, service};
use crate::shared::identity::{Event, Reason};
pub async fn execute(store: &Arc<Store>, token: &str, command: Command) -> Result<Value> {
    let (action, id, engine) = match &command {
        Command::PostgresGrants(_) | Command::Lifecycle(_) | Command::GrantPlan(_) => {
            return service::dispatch(store, token, command).await;
        }
        Command::Privileges(r) => ("inventory.privileges", Some(r.reference()), r.engine()),
        Command::Matrix(r) => ("inventory.matrix", Some(r.first()?.reference()), r.first()?.engine()),
        Command::CheckAction(r) => ("inventory.checkAction", Some(r.target.reference()), r.target.engine()),
        Command::List => ("connections.list", None, "control"),
        Command::Save(edit) => ("connections.save", edit.previous.as_ref(), edit.profile.engine.as_str()),
        Command::Remove(r) => ("connections.remove", Some(r), "unknown"),
        Command::Activity(r) => ("connections.activity", Some(r), "unknown"),
        Command::Check(r) => ("connections.check", Some(r), "unknown"),
        Command::Principals(r) => ("connections.principals", Some(r), "unknown"),
    };
    let target = id.map(|r| r.id.clone());
    let event = Event::new(action, target.as_deref().unwrap_or(action), engine)?;
    let mut event = event.start(store, token, target).await?;
    let result = service::dispatch(store, token, command).await;
    if let Some(id) = result.as_ref().ok().and_then(|d| d["connection"]["id"].as_str()) {
        event.saved(id);
    }
    event.finish(store, Reason::from_result(&result)).await?;
    result
}
