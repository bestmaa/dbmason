mod budget;
mod config;
pub mod identity;
mod load;
pub mod reader;
mod session;
pub use config::Target;
pub use session::Session;
use std::sync::{Arc, Mutex};

#[derive(Clone)]
pub struct App {
    pub session: Option<Arc<Mutex<Session>>>,
    pub store: Option<Arc<identity::Store>>,
    pub pilot: Option<Arc<(Target, Target)>>,
    pub inventory: Arc<tokio::sync::Semaphore>,
    pub reads: Arc<budget::Budget>,
    pub probes: Arc<tokio::sync::Semaphore>,
    pub slots: Arc<tokio::sync::Semaphore>,
}
