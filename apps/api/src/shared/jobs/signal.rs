use super::Stop;
use tokio::sync::watch;

#[derive(Clone)]
pub struct Signal(watch::Sender<Option<Stop>>);

impl Signal {
    pub(super) fn new() -> Self {
        Self(watch::channel(None).0)
    }
    pub fn stop(&self, reason: Stop) {
        self.0.send_if_modified(|current| {
            if current.is_some() {
                return false;
            }
            *current = Some(reason);
            true
        });
    }
    pub fn reason(&self) -> Option<Stop> {
        *self.0.borrow()
    }
    pub async fn cancelled(&self) {
        let mut receiver = self.0.subscribe();
        let _ = receiver.wait_for(Option::is_some).await;
    }
}
