mod buffered;
mod cancel;
mod input;
mod stream;
use super::{Error, identity};
use crate::{features::connections, shared::App};
use axum::body::Bytes;
use axum::extract::{Path, State};
use axum::http::{HeaderMap, StatusCode, header};
use axum::response::Response;
pub async fn handle(
    State(app): State<App>,
    headers: HeaderMap,
    Path((engine, op)): Path<(String, String)>,
    body: Bytes,
) -> Result<Response, Error> {
    if !matches!(op.as_str(), "read" | "stream" | "cancel") {
        return Err(StatusCode::METHOD_NOT_ALLOWED);
    }
    input::session(&headers)?;
    input::validate(&headers, &engine)?;
    let token = identity::token(&headers);
    match op.as_str() {
        "stream" => stream::start(app, token, engine, body).await,
        "cancel" => cancel::handle(&app, &token, &engine, body).await,
        _ => buffered::read(&app, &token, &engine, body).await,
    }
}
