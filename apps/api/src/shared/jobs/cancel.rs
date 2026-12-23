use super::{Jobs, Stop};
use crate::shared::identity::Error;
use openssl::sha::sha256;

impl Jobs {
    pub fn cancel(&self, id: &str, actor: i64, token: &str, engine: &str) -> Result<(), Error> {
        let entries = self.0.lock().map_err(|_| Error::Store)?;
        let entry = entries
            .get(id)
            .filter(|entry| {
                entry.actor == actor && entry.session == sha256(token.as_bytes()) && entry.engine == engine
            })
            .ok_or(Error::Conflict)?;
        entry.signal.stop(Stop::Cancelled);
        Ok(())
    }
}
