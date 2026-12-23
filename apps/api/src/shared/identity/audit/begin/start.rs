use super::{Arc, Event, Reason, Result, Store};
impl Event {
    pub async fn start(mut self, store: &Arc<Store>, token: &str, id: Option<String>) -> Result<Self> {
        store
            .authorized(token, move |db, actor| {
                self.actor = actor.id;
                if let Some(id) = id {
                    self.lookup(db, id)?;
                }
                self.append(db, Reason::Requested)?;
                Ok(self)
            })
            .await
    }
}
