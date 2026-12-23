use super::{Json, StatusCode, identity};
use crate::shared::identity::Error;
use axum::response::{IntoResponse, Response};
use serde_json::Value;
pub fn render(result: Result<Value, Error>) -> Response {
    match result {
        Ok(data) => Json(data).into_response(),
        Err(Error::Incomplete(id)) => {
            let body = serde_json::json!({"error":{"code":"AUDIT_INCOMPLETE","requestId":id}});
            (StatusCode::SERVICE_UNAVAILABLE, Json(body)).into_response()
        }
        Err(error) => identity::status(error).into_response(),
    }
}
