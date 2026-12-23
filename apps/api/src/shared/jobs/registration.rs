use super::{Jobs, Signal};
use std::sync::Arc;

pub struct Registration {
    pub(super) jobs: Arc<Jobs>,
    pub id: String,
    pub signal: Signal,
}

impl Drop for Registration {
    fn drop(&mut self) {
        if let Ok(mut entries) = self.jobs.0.lock() {
            entries.remove(&self.id);
        }
    }
}
