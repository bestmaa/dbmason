mod config;
mod session;
pub use config::Target;
pub use session::Session;
use std::sync::{Arc, Mutex};

#[derive(Clone)]
pub struct App {
    pub session: Arc<Mutex<Session>>,
    pub postgres: Arc<Target>,
    pub mysql: Arc<Target>,
    pub slots: Arc<tokio::sync::Semaphore>,
}

impl App {
    pub fn load() -> std::io::Result<Self> {
        Ok(Self {
            session: Arc::new(Mutex::new(Session::start()?)),
            postgres: Arc::new(Target::load("PG")?),
            mysql: Arc::new(Target::load("MYSQL")?),
            slots: Arc::new(tokio::sync::Semaphore::new(2)),
        })
    }
}
