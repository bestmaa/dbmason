use super::Error;
use super::verify::check;
use crate::shared::App;
use axum::{
    extract::State,
    http::{HeaderMap, StatusCode, header},
    response::IntoResponse,
};
const DENY: Error = StatusCode::UNAUTHORIZED;
pub async fn login(State(app): State<App>, body: String) -> Result<impl IntoResponse, Error> {
    let token = app.session.as_ref().ok_or(DENY)?.lock().map_err(|_| DENY)?.redeem(&body).ok_or(DENY)?;
    Ok([(
        header::SET_COOKIE,
        format!("dbmason_pilot={token}; HttpOnly; SameSite=Strict; Path=/api/v1; Max-Age=900"),
    )])
}
pub async fn logout(State(app): State<App>, headers: HeaderMap) -> Result<impl IntoResponse, Error> {
    check(&app, &headers).await?;
    app.session.as_ref().ok_or(DENY)?.lock().map_err(|_| DENY)?.revoke();
    Ok([(header::SET_COOKIE, "dbmason_pilot=; HttpOnly; SameSite=Strict; Path=/api/v1; Max-Age=0")])
}
