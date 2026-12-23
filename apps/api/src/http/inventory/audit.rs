use super::{App, Error, HeaderMap, StatusCode};
use crate::http::identity;
use crate::shared::identity::{Event, Reason};
pub async fn begin(app: &App, headers: &HeaderMap, engine: &str) -> Result<Option<Event>, Error> {
    let Some(store) = &app.store else { return Ok(None) };
    let event = Event::new("inventory.catalog", engine, engine).map_err(identity::status)?;
    event.start(store, &identity::token(headers), None).await.map(Some).map_err(identity::status)
}
pub async fn end<T>(app: &App, event: Option<Event>, result: Result<T, Error>) -> Result<T, Error> {
    if let (Some(store), Some(event)) = (&app.store, event) {
        let reason = match result.as_ref().map_err(|status| *status) {
            Ok(_) => Reason::Completed,
            Err(StatusCode::FORBIDDEN | StatusCode::UNAUTHORIZED) => Reason::Denied,
            Err(StatusCode::GATEWAY_TIMEOUT) => Reason::Timeout,
            Err(StatusCode::TOO_MANY_REQUESTS) => Reason::Busy,
            Err(_) => Reason::Remote,
        };
        event.finish(store, reason).await.map_err(identity::status)?;
    }
    result
}
