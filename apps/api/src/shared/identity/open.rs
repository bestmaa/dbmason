use super::{Arc, Connection, Error, Mutex, Result, Store, Vault, fresh, policy};

mod init;
mod ready;
mod validate;
pub use init::initialize;
mod lock;
impl Store {
    pub fn open(path: std::ffi::OsString, preflight: super::Preflight) -> Result<Self> {
        let (lease, db) = lock::acquire(path)?;
        validate::schema(&db)?;
        let vault = Vault::new(&std::env::var("CONNECTION_ENCRYPTION_KEY").map_err(|_| Error::Store)?)?;
        preflight(&db)?;
        let setup = if fresh(&db)? {
            Some(super::bootstrap::setup_key()?)
        } else {
            policy::require_owner(&db)?;
            vault.verify_enrollment(&db)?;
            None
        };
        Ok(Self {
            _lease: lease,
            db: Mutex::new(db),
            vault,
            setup,
            capacity: Arc::new(tokio::sync::Semaphore::new(8)),
        })
    }
}
