use super::{Context, Error, Event, Reason, Result, json};
impl Context<'_> {
    pub async fn intent(&self, index: usize) -> Result<Event> {
        let r = self.request;
        let key = json!([r.connection.id, r.database, r.user, r.host, index, r.steps[index]]).to_string();
        let mut event = Event::new("permissions.mysqlStep", &key, "mysql")?;
        event.link(r.confirm.as_deref().ok_or(Error::Invalid)?);
        event.start(self.store, self.token, Some(r.connection.id.clone())).await
    }
    pub async fn record(&self, event: Event, verified: bool) -> Result<()> {
        let reason = if verified { Reason::Verified } else { Reason::Uncertain };
        event.finish(self.store, reason).await
    }
}
