use super::{Error, Result, StreamJob, storage};

impl StreamJob {
    pub(super) async fn authorize(&self) -> Result<()> {
        let reference = self.reference.clone();
        let export = self.export;
        self.store
            .authorized(&self.token, move |db, actor| {
                if !actor.catalog || (export && !actor.can_export) {
                    return Err(Error::Forbidden);
                }
                storage::load(db, &reference)?;
                Ok(())
            })
            .await
    }
}
