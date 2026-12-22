mod auth;
mod codes;
mod compat;
mod failure;
mod guard;
mod headers;
mod inventory;
mod verify;
use crate::shared::App;
use axum::{
    Router,
    extract::DefaultBodyLimit,
    http::StatusCode,
    routing::{get, post},
};
use tower_http::services::ServeDir;
type Error = StatusCode;

pub fn router(app: App) -> Router {
    Router::new()
        .route("/api/v1/session", post(auth::login).delete(auth::logout))
        .route("/api/v1/catalog/{engine}", get(compat::pilot))
        .route("/api/v1/workspace/{engine}/{operation}", get(inventory::inventory))
        .layer(axum::middleware::from_fn(guard::validate))
        .fallback_service(ServeDir::new("apps/web/dist"))
        .layer(DefaultBodyLimit::max(1024))
        .layer(axum::middleware::from_fn(headers::headers))
        .with_state(app)
}
