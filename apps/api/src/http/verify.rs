use super::Error;
use crate::shared::App;
use axum::http::{HeaderMap, StatusCode, header};
const DENY: Error = StatusCode::UNAUTHORIZED;
pub fn check(app: &App, headers: &HeaderMap) -> Result<(), Error> {
    let token = headers
        .get(header::COOKIE)
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.split(';').find_map(|c| c.trim().strip_prefix("dbmason_pilot=")))
        .ok_or(DENY)?;
    if !app.session.lock().map_err(|_| DENY)?.allows(token) {
        return Err(DENY);
    }
    Ok(())
}
