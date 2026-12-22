mod config;
pub mod identity;
mod load;
mod session;
pub use config::Target;
pub use session::Session;
use std::sync::{Arc, Mutex};

#[derive(Clone)]
pub struct App {
    pub session: Option<Arc<Mutex<Session>>>,
    pub store: Option<Arc<identity::Store>>,
    pub postgres: Arc<Target>,
    pub mysql: Arc<Target>,
    pub slots: Arc<tokio::sync::Semaphore>,
}
