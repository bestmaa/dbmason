use super::{App, Bytes, Error, Response, StatusCode, connections, identity};
use axum::response::IntoResponse;

#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
struct Cancel {
    id: String,
}

pub async fn handle(app: &App, token: &str, engine: &str, body: Bytes) -> Result<Response, Error> {
    let request: Cancel = serde_json::from_slice(&body).map_err(|_| StatusCode::BAD_REQUEST)?;
    connections::cancel_workspace(app, token, engine, &request.id).await.map_err(identity::status)?;
    Ok(StatusCode::NO_CONTENT.into_response())
}
