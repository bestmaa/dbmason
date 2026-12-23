use super::{Bytes, Error, Response, StatusCode, connections, identity};
use crate::shared::App;
use axum::{body::Body, http::header, response::IntoResponse};
use futures_util::stream::unfold;

pub async fn start(app: App, token: String, engine: String, body: Bytes) -> Result<Response, Error> {
    let request = serde_json::from_slice(&body).map_err(|_| StatusCode::BAD_REQUEST)?;
    let receiver =
        connections::stream_workspace(app, token, engine, request).await.map_err(identity::status)?;
    let stream = unfold(receiver, |mut receiver| async {
        receiver.recv().await.map(|bytes| (Ok::<_, std::convert::Infallible>(bytes), receiver))
    });
    Ok((
        [
            (header::CONTENT_TYPE, "application/x-ndjson"),
            (header::HeaderName::from_static("x-accel-buffering"), "no"),
        ],
        Body::from_stream(stream),
    )
        .into_response())
}
