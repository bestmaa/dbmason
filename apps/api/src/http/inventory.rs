use super::{Error, verify};
use crate::{features::catalog, shared::App};
use axum::{
    Json,
    extract::{Path, State},
    http::{HeaderMap, StatusCode},
};
pub(super) async fn inventory(
    State(app): State<App>,
    headers: HeaderMap,
    Path(engine): Path<String>,
) -> Result<Json<catalog::Inventory>, Error> {
    verify::check(&app, &headers)?;
    let data = tokio::time::timeout(std::time::Duration::from_secs(5), catalog::read(&app, &engine))
        .await
        .map_err(|_| StatusCode::GATEWAY_TIMEOUT)??;
    verify::check(&app, &headers)?;
    Ok(Json(data))
}
