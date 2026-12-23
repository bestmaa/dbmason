use super::failure::response;
use axum::{body::to_bytes, extract::Request, http::StatusCode, middleware::Next, response::Response};

pub async fn validate(req: Request, next: Next) -> Response {
    let path = req.uri().path();
    let workspace = path.starts_with("/api/v1/workspace/");
    let read = workspace && path.ends_with("/read") && req.method() == "POST";
    let login = path == "/api/v1/session" && req.method() == "POST";
    let identity = matches!(path, "/api/v1/identity" | "/api/v1/connections") && req.method() == "POST";
    let limit = match (identity, login, workspace) {
        (true, _, _) => 8192,
        (_, true, _) => 1024,
        (_, _, true) => 262_144,
        _ => 65_536,
    };
    let (parts, body) = req.into_parts();
    let Ok(bytes) = to_bytes(body, limit).await else {
        return response(StatusCode::PAYLOAD_TOO_LARGE);
    };
    if parts.uri.query().is_some() || (!read && !login && !identity && !bytes.is_empty()) {
        return response(StatusCode::BAD_REQUEST);
    }
    let result = next.run(Request::from_parts(parts, bytes.into())).await;
    if workspace && !result.status().is_success() {
        return response(result.status());
    }
    result
}
