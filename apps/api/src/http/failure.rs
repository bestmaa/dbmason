use crate::features::catalog::Failure;
use axum::{
    Json,
    http::StatusCode,
    response::{IntoResponse, Response},
};

pub fn status(error: Failure) -> StatusCode {
    match error {
        Failure::Engine => StatusCode::NOT_FOUND,
        Failure::Unsupported => StatusCode::UNPROCESSABLE_ENTITY,
        Failure::Busy => StatusCode::TOO_MANY_REQUESTS,
        Failure::Unavailable => StatusCode::BAD_GATEWAY,
    }
}

pub fn response(status: StatusCode) -> Response {
    let code = super::codes::code(status.as_u16());
    let error = std::collections::BTreeMap::from([("code", code)]);
    (status, Json(std::collections::BTreeMap::from([("error", error)]))).into_response()
}
