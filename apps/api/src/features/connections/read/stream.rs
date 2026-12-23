mod authorize;
mod cancel;
mod run;
mod sink;
mod start;
use super::{App, Error, Operation, Request, Result, Store, Value, history, json, storage};
use crate::shared::jobs::{Registration, Signal, Stop};
pub use cancel::cancel as stop_query;
pub use start::start as start_query;
use std::sync::Arc;
use tokio::sync::mpsc;

pub struct StreamJob {
    signal: Signal,
    sender: mpsc::Sender<Vec<u8>>,
    store: Arc<Store>,
    token: String,
    reference: super::Reference,
    history: Option<history::Capture>,
    export: bool,
}
