use super::super::query_library::history;
use super::{Arc, Request, Store};
pub(super) use history::Capture;

pub async fn capture(store: &Arc<Store>, token: &str, engine: &str, request: &Request) -> Option<Capture> {
    // History is optional. A failed preferences read must never enable recording.
    history::capture(store, token, engine, request).await.ok().flatten()
}

pub async fn record(store: &Arc<Store>, token: &str, capture: Option<Capture>, completed: bool) -> bool {
    if completed && let Some(capture) = capture {
        return history::record(store, token, capture).await.is_err();
    }
    false
}
