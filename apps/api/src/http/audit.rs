use super::{Error, identity};
use crate::shared::App;
use crate::shared::identity::page;
use axum::{
    Json,
    extract::{Path, State},
    http::{HeaderMap, StatusCode},
};
use serde_json::Value;
pub async fn review(
    State(app): State<App>,
    headers: HeaderMap,
    Path((view, cursor)): Path<(String, String)>,
) -> Result<Json<Value>, Error> {
    let store = app.store.ok_or(StatusCode::UNAUTHORIZED)?;
    let before = match cursor.as_str() {
        "latest" => i64::MAX,
        _ => cursor.parse::<i64>().map_err(|_| StatusCode::BAD_REQUEST)?,
    };
    page(&store, &identity::token(&headers), &view, before).await.map(Json).map_err(identity::status)
}
