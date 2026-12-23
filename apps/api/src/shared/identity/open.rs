use super::{Arc, Connection, Error, Mutex, Result, Store, Vault};

mod init;
mod ready;
mod startup;
mod validate;
pub use init::initialize;
mod lock;
impl Store {
    pub fn open(path: std::ffi::OsString, preflight: super::Preflight) -> Result<Self> {
        let (lease, db) = lock::acquire(path)?;
        validate::schema(&db)?;
        let vault = Vault::new(&std::env::var("CONNECTION_ENCRYPTION_KEY").map_err(|_| Error::Store)?)?;
        let setup = startup::prepare(&db, &vault, preflight)?;
        Ok(Self {
            _lease: lease,
            db: Mutex::new(db),
            vault,
            setup,
            capacity: Arc::new(tokio::sync::Semaphore::new(8)),
        })
    }
}
