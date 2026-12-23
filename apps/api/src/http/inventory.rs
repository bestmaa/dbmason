mod audit;
use super::{Error, verify};
use crate::{features::catalog, shared::App};
use axum::{
    Json,
    extract::{Path, State},
    http::{HeaderMap, StatusCode},
};

pub async fn inventory(
    State(app): State<App>,
    headers: HeaderMap,
    Path((engine, operation)): Path<(String, String)>,
) -> Result<Json<catalog::Catalog>, Error> {
    let event = audit::begin(&app, &headers, &engine).await?;
    let result = async {
        verify::check(&app, &headers).await?;
        let command = catalog::Command::resolve(&engine, &operation).map_err(super::failure::status)?;
        let data = tokio::time::timeout(std::time::Duration::from_secs(5), catalog::read(&app, command))
            .await
            .map_err(|_| StatusCode::GATEWAY_TIMEOUT)?
            .map_err(super::failure::status)?;
        verify::check(&app, &headers).await?;
        Ok(Json(data))
    }
    .await;
    audit::end(&app, event, result).await
}
