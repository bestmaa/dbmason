mod policy;
use super::failure::response;
use axum::{body::to_bytes, extract::Request, http::StatusCode, middleware::Next, response::Response};

pub async fn validate(req: Request, next: Next) -> Response {
    let policy = policy::classify(&req);
    let (parts, body) = req.into_parts();
    let Ok(bytes) = to_bytes(body, policy.limit).await else {
        return response(StatusCode::PAYLOAD_TOO_LARGE);
    };
    if parts.uri.query().is_some() || (!policy.allow_body && !bytes.is_empty()) {
        return response(StatusCode::BAD_REQUEST);
    }
    let result = next.run(Request::from_parts(parts, bytes.into())).await;
    if policy.workspace && !result.status().is_success() {
        return response(result.status());
    }
    result
}
