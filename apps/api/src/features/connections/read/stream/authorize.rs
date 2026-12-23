use super::{Error, Result, StreamJob, storage};

impl StreamJob {
    pub(super) async fn authorize(&self) -> Result<()> {
        let reference = self.reference.clone();
        self.store
            .authorized(&self.token, move |db, actor| {
                if !actor.catalog {
                    return Err(Error::Forbidden);
                }
                storage::load(db, &reference)?;
                Ok(())
            })
            .await
    }
}
