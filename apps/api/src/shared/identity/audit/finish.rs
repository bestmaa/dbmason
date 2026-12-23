use super::{Arc, Error, Event, Reason, Result, Store};
use serde_json::json;
impl Event {
    pub fn saved(&mut self, id: &str) {
        self.target = super::fingerprint(id);
    }
    pub async fn finish(self, store: &Arc<Store>, reason: Reason) -> Result<()> {
        // Keep the original actor even if the session expires mid-operation.
        let writer = store.clone();
        let id = self.id.clone();
        let written = tokio::task::spawn_blocking(move || {
            let result = writer.db.lock().map_err(|_| Error::Store).and_then(|db| self.append(&db, reason));
            self.log(if result.is_ok() { reason } else { Reason::Missing });
            result
        })
        .await;
        if matches!(written, Ok(Ok(()))) { Ok(()) } else { Err(Error::Incomplete(id)) }
    }
    fn log(&self, reason: Reason) {
        let record = json!({"requestId": self.id, "action": self.action, "actorId": self.actor,
            "engine": self.engine, "reason": reason, "durationMs":self.start.elapsed().as_millis()});
        use std::io::Write;
        let _ = writeln!(std::io::stderr().lock(), "{record}");
    }
}
