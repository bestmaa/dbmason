mod authorized;
use super::{Action, Arc, Error, Reply, Result, Store};
use openssl::sha::sha256;
use rusqlite::TransactionBehavior;
impl Store {
    pub async fn run(self: &Arc<Self>, token: String, action: Action) -> Result<Reply> {
        let permit = self.capacity.clone().try_acquire_owned().map_err(|_| Error::Busy)?;
        let store = self.clone();
        tokio::task::spawn_blocking(move || {
            let _permit = permit;
            let mut db = store.db.lock().map_err(|_| Error::Store)?;
            let tx = db.transaction_with_behavior(TransactionBehavior::Immediate)?;
            let result = store.dispatch(&tx, sha256(token.as_bytes()), action);
            // Only an explicitly counted authentication failure may persist on error.
            if matches!(result, Ok(_) | Err(Error::Attempt)) {
                tx.commit()?;
            }
            result
        })
        .await
        .map_err(|_| Error::Store)?
    }
}
