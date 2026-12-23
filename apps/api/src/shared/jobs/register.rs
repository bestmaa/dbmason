use super::{Entry, Jobs, Registration, Signal};
use crate::shared::identity::Error;
use openssl::sha::sha256;
use std::sync::Arc;

impl Jobs {
    pub fn register(self: &Arc<Self>, actor: i64, token: &str, engine: &str) -> Result<Registration, Error> {
        let mut entries = self.0.lock().map_err(|_| Error::Store)?;
        if entries.len() >= 10 {
            return Err(Error::Busy);
        }
        let mut bytes = [0; 16];
        getrandom::fill(&mut bytes).map_err(|_| Error::Store)?;
        let id = hex::encode(bytes);
        if entries.contains_key(&id) {
            return Err(Error::Busy);
        }
        let signal = Signal::new();
        let entry =
            Entry { actor, session: sha256(token.as_bytes()), engine: engine.into(), signal: signal.clone() };
        entries.insert(id.clone(), entry);
        Ok(Registration { jobs: self.clone(), id, signal })
    }
}
