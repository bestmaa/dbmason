use super::{App, Error, Request, Result, Value, json, service};
use crate::shared::identity::{Event, Reason};
pub async fn execute(app: &App, token: &str, engine: &str, request: Request) -> Result<Value> {
    let store = app.store.as_ref().ok_or(Error::Denied)?;
    let id = &request.connection.id;
    let target = json!([id, request.database, request.user, request.host]).to_string();
    let event = Event::new(request.operation.action(), &target, engine)?;
    let event = event.start(store, token, Some(id.clone())).await?;
    let result = service::execute(app, token, engine, request).await;
    event.finish(store, Reason::from_result(&result)).await?;
    result
}
