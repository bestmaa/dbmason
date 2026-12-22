use super::Error;
use crate::shared::App;
use axum::http::{HeaderMap, StatusCode, header};
const DENY: Error = StatusCode::UNAUTHORIZED;
pub async fn check(app: &App, headers: &HeaderMap) -> Result<(), Error> {
    if let Some(store) = &app.store {
        store
            .run(super::identity::token(headers), crate::shared::identity::Action::Catalog)
            .await
            .map_err(super::identity::status)?;
        return Ok(());
    }
    let token = headers
        .get(header::COOKIE)
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.split(';').find_map(|c| c.trim().strip_prefix("dbmason_pilot=")))
        .ok_or(DENY)?;
    if !app.session.as_ref().ok_or(DENY)?.lock().map_err(|_| DENY)?.allows(token) {
        return Err(DENY);
    }
    Ok(())
}
