mod result;
use super::{Error, identity};
use crate::{features::connections, shared::App};
use axum::response::Response;
use axum::{
    Json,
    body::Bytes,
    extract::State,
    http::{HeaderMap, StatusCode, header},
};
pub async fn handle(State(app): State<App>, headers: HeaderMap, body: Bytes) -> Result<Response, Error> {
    let store = app.store.ok_or(StatusCode::UNAUTHORIZED)?;
    let token = identity::token(&headers);
    if token.is_empty() {
        return Err(StatusCode::UNAUTHORIZED);
    }
    if headers.get(header::CONTENT_TYPE).and_then(|v| v.to_str().ok()).and_then(|s| s.split(';').next())
        != Some("application/json")
    {
        return Err(StatusCode::UNSUPPORTED_MEDIA_TYPE);
    }
    let command = serde_json::from_slice(&body).map_err(|_| StatusCode::BAD_REQUEST)?;
    let _permit = app.slots.try_acquire().map_err(|_| StatusCode::TOO_MANY_REQUESTS)?;
    Ok(result::render(connections::execute(&store, &token, command).await))
}
