use crate::shared::App;
use axum::{extract::State, http::StatusCode};
pub async fn ready(State(app): State<App>) -> Result<&'static str, StatusCode> {
    let store = app.store.ok_or(StatusCode::SERVICE_UNAVAILABLE)?;
    let permit = app.probes.try_acquire_owned().map_err(|_| StatusCode::SERVICE_UNAVAILABLE)?;
    let valid = tokio::task::spawn_blocking(move || {
        let _permit = permit;
        store.ready()
    })
    .await
    .unwrap_or(false);
    if valid { Ok("ready") } else { Err(StatusCode::SERVICE_UNAVAILABLE) }
}
