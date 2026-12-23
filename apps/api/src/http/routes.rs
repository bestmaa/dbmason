use super::{
    audit, auth, compat, connections, guard, headers, identity, inventory, locations, query_library, read,
};
use axum::routing::{get, post};
pub fn router(app: crate::shared::App, origin: String) -> axum::Router {
    axum::Router::new()
        .route("/api/health", get(super::health::ready))
        .route("/api/v1/audit/{view}/{cursor}", get(audit::review))
        .route("/api/v1/connections", post(connections::handle))
        .route("/api/v1/query-library", post(query_library::handle))
        .route("/api/v1/locations", post(locations::handle))
        .route("/api/v1/identity", get(identity::current).post(identity::update))
        .route("/api/v1/session", post(auth::login).delete(auth::logout))
        .route("/api/v1/catalog/{engine}", get(compat::pilot))
        .route("/api/v1/workspace/{engine}/{operation}", get(inventory::inventory).post(read::handle))
        .layer(axum::middleware::from_fn(guard::validate))
        .fallback_service(tower_http::services::ServeDir::new("apps/web/dist"))
        .layer(axum::extract::DefaultBodyLimit::max(262_144))
        .layer(axum::middleware::from_fn_with_state(origin, headers::headers))
        .with_state(app)
}
