use super::super::{Arc, Connection, Error, Result, Store, policy};
use openssl::sha::sha256;
use rusqlite::TransactionBehavior;

impl Store {
    pub async fn authorized<T, F>(self: &Arc<Self>, token: &str, work: F) -> Result<T>
    where
        T: Send + 'static,
        F: FnOnce(&Connection, &policy::Actor) -> Result<T> + Send + 'static,
    {
        let permit = self.capacity.clone().try_acquire_owned().map_err(|_| Error::Busy)?;
        let store = self.clone();
        let digest = sha256(token.as_bytes());
        tokio::task::spawn_blocking(move || {
            let _permit = permit;
            let mut db = store.db.lock().map_err(|_| Error::Store)?;
            let tx = db.transaction_with_behavior(TransactionBehavior::Immediate)?;
            let actor = policy::resolve(&tx, &digest)?.ok_or(Error::Denied)?;
            let result = work(&tx, &actor)?;
            tx.commit()?;
            Ok(result)
        })
        .await
        .map_err(|_| Error::Store)?
    }
}
