mod cookie;
mod input;
mod response;
use crate::shared::{App, identity::Action};
use axum::{
    Json,
    extract::State,
    http::{HeaderMap, StatusCode, header},
    response::{IntoResponse, Response},
};
pub use cookie::{status, token};

pub async fn current(State(app): State<App>, headers: HeaderMap) -> Result<Response, StatusCode> {
    if app.store.is_none() {
        return Ok(Json(serde_json::json!({"mode":"pilot"})).into_response());
    }
    response::execute(app, headers, Action::Current).await
}

pub async fn update(
    State(app): State<App>,
    headers: HeaderMap,
    body: axum::body::Bytes,
) -> Result<Response, StatusCode> {
    let action = input::parse(&headers, &body)?;
    response::execute(app, headers, action).await
}
