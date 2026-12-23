use super::super::{Arc, Error, Operation, Request, Result, Store, json, storage};
use crate::shared::identity::Event;

pub fn query(request: &Request, engine: &str) -> Result<()> {
    request.validate(engine)?;
    matches!(request.operation, Operation::Query { .. }).then_some(()).ok_or(Error::Invalid)
}

pub async fn actor(store: &Arc<Store>, token: &str, request: &Request) -> Result<i64> {
    let reference = request.connection.clone();
    store
        .authorized(token, move |db, actor| {
            if !actor.catalog {
                return Err(Error::Forbidden);
            }
            storage::load(db, &reference)?;
            Ok(actor.id)
        })
        .await
}

pub async fn audit(store: &Arc<Store>, token: &str, engine: &str, request: &Request) -> Result<Event> {
    let target = json!([request.connection.id, request.database, request.user, request.host]).to_string();
    let event = Event::new("workspace.query", &target, engine)?;
    event.start(store, token, Some(request.connection.id.clone())).await
}
