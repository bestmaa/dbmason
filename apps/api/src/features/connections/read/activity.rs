use super::super::locations;
use super::{Arc, Request, Store, history};

#[derive(Default)]
pub struct Capture {
    history: Option<history::Capture>,
    location: Option<locations::Capture>,
}

pub async fn capture(store: &Arc<Store>, token: &str, engine: &str, request: &Request) -> Capture {
    Capture {
        history: history::capture(store, token, engine, request).await,
        location: locations::capture(store, token, engine, request).await.ok().flatten(),
    }
}

pub async fn record(store: &Arc<Store>, token: &str, capture: Capture, completed: bool) -> bool {
    if completed && let Some(location) = capture.location {
        let _ = locations::record(store, token, location).await;
    }
    history::record(store, token, capture.history, completed).await
}
