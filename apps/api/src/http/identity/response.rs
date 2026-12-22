use super::{Action, App, HeaderMap, IntoResponse, Json, Response, StatusCode, header, status, token};
use crate::shared::identity::Reply;
pub async fn execute(app: App, headers: HeaderMap, action: Action) -> Result<Response, StatusCode> {
    let store = app.store.ok_or(StatusCode::NOT_FOUND)?;
    let reply = store.run(token(&headers), action).await.map_err(status)?;
    let (value, seconds, body) = match reply {
        Reply::Data(data) => return Ok(Json(data).into_response()),
        Reply::Session(value) => (value, 900, serde_json::json!({"signedIn":true})),
        Reply::Clear => (String::new(), 0, serde_json::json!({"signedIn":false})),
        Reply::Codes(codes) => (String::new(), 0, serde_json::json!({"codes":codes})),
    };
    let cookie =
        format!("__Host-dbmason={value}; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age={seconds}");
    Ok(([(header::SET_COOKIE, cookie)], Json(body)).into_response())
}
