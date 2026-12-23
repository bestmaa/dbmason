use super::{Context, Error, Result, authorize};
impl Context<'_> {
    pub async fn check(&self) -> Result<()> {
        let live = authorize::load(self.store, self.token, &self.request.connection).await?;
        if live.actor != self.session.actor || live.engine != "postgresql" {
            return Err(Error::Conflict);
        }
        Ok(())
    }
}
