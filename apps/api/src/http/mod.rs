mod auth;
mod codes;
mod compat;
mod connections;
mod failure;
mod guard;
mod headers;
mod identity;
mod inventory;
mod read;
mod verify;
use crate::shared::App;
use axum::routing::{get, post};
use tower_http::services::ServeDir;
type Error = axum::http::StatusCode;

pub fn router(app: App) -> axum::Router {
    axum::Router::new()
        .route("/api/v1/connections", post(connections::handle))
        .route("/api/v1/identity", get(identity::current).post(identity::update))
        .route("/api/v1/session", post(auth::login).delete(auth::logout))
        .route("/api/v1/catalog/{engine}", get(compat::pilot))
        .route("/api/v1/workspace/{engine}/{operation}", get(inventory::inventory).post(read::handle))
        .layer(axum::middleware::from_fn(guard::validate))
        .fallback_service(ServeDir::new("apps/web/dist"))
        .layer(axum::extract::DefaultBodyLimit::max(262_144))
        .layer(axum::middleware::from_fn(headers::headers))
        .with_state(app)
}
