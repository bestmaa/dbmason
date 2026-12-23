mod input;
use super::{Error, identity, verify};
use crate::{features::connections, shared::App};
use axum::{
    Json,
    body::Bytes,
    extract::{Path, State},
    http::{HeaderMap, StatusCode, header},
};
use serde_json::Value;
pub async fn handle(
    State(app): State<App>,
    headers: HeaderMap,
    Path((engine, op)): Path<(String, String)>,
    body: Bytes,
) -> Result<Json<Value>, Error> {
    if op != "read" {
        return Err(StatusCode::METHOD_NOT_ALLOWED);
    }
    verify::check(&app, &headers).await?;
    input::validate(&headers, &engine)?;
    let request = serde_json::from_slice(&body).map_err(|_| StatusCode::BAD_REQUEST)?;
    connections::workspace(&app, &identity::token(&headers), &engine, request)
        .await
        .map(Json)
        .map_err(identity::status)
}
