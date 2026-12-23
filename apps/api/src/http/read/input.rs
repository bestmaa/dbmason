use super::{HeaderMap, StatusCode, header};
pub fn validate(headers: &HeaderMap, engine: &str) -> Result<(), StatusCode> {
    if !matches!(engine, "mysql" | "postgresql") {
        return Err(StatusCode::NOT_FOUND);
    }
    let mime =
        headers.get(header::CONTENT_TYPE).and_then(|v| v.to_str().ok()).and_then(|s| s.split(';').next());
    if mime != Some("application/json") {
        return Err(StatusCode::BAD_REQUEST);
    }
    Ok(())
}

pub fn session(headers: &HeaderMap) -> Result<(), StatusCode> {
    if super::identity::token(headers).is_empty() {
        return Err(StatusCode::UNAUTHORIZED);
    }
    Ok(())
}
