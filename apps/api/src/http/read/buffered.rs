use super::{App, Bytes, Error, Response, StatusCode, connections, identity};
use axum::{Json, response::IntoResponse};
use serde_json::Value;

pub async fn read(app: &App, token: &str, engine: &str, body: Bytes) -> Result<Response, Error> {
    let request = serde_json::from_slice(&body).map_err(|_| StatusCode::BAD_REQUEST)?;
    connections::workspace(app, token, engine, request)
        .await
        .map(|value: Value| Json(value).into_response())
        .map_err(identity::status)
}
