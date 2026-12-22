use super::{Action, HeaderMap, StatusCode, header};
pub fn parse(headers: &HeaderMap, body: &[u8]) -> Result<Action, StatusCode> {
    if headers.get(header::CONTENT_TYPE).and_then(|h| h.to_str().ok()).and_then(|s| s.split(';').next())
        != Some("application/json")
    {
        return Err(StatusCode::UNSUPPORTED_MEDIA_TYPE);
    }
    serde_json::from_slice(body).map_err(|_| StatusCode::BAD_REQUEST)
}
