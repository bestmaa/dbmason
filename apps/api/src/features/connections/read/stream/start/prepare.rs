mod admission;
mod validate;
use super::super::{Arc, Error, Operation, Request, Result, Store, json, storage};
use crate::shared::identity::Event;
pub use admission::admit;
pub use validate::query;

pub async fn actor(store: &Arc<Store>, token: &str, request: &Request) -> Result<i64> {
    let reference = request.connection.clone();
    let export = matches!(&request.operation, Operation::Export(_));
    store
        .authorized(token, move |db, actor| {
            if !actor.catalog || (export && !actor.can_export) {
                return Err(Error::Forbidden);
            }
            storage::load(db, &reference)?;
            Ok(actor.id)
        })
        .await
}

pub async fn audit(store: &Arc<Store>, token: &str, engine: &str, request: &Request) -> Result<Event> {
    let mut target = json!([request.connection.id, request.database, request.user, request.host]).to_string();
    if let Operation::Export(export) = &request.operation {
        target.push_str(&export.scope());
    }
    let event = Event::new(request.operation.action(), &target, engine)?;
    event.start(store, token, Some(request.connection.id.clone())).await
}
