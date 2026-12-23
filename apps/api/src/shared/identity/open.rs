use super::{Arc, Connection, Error, Mutex, Result, Store, Vault, fresh, policy};

use rusqlite::OpenFlags;
impl Store {
    pub fn open(path: std::ffi::OsString, preflight: super::Preflight) -> Result<Self> {
        let db = Connection::open_with_flags(
            path,
            OpenFlags::SQLITE_OPEN_READ_WRITE | OpenFlags::SQLITE_OPEN_NOFOLLOW,
        )?;
        db.execute_batch("PRAGMA trusted_schema=OFF; PRAGMA foreign_keys=ON; PRAGMA synchronous=FULL")?;
        if db.query_row("PRAGMA application_id", [], |r| r.get::<_, i64>(0))? != 1145195859
            || db.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))? != 1
        {
            return Err(Error::Store);
        }
        let vault = Vault::new(&std::env::var("CONNECTION_ENCRYPTION_KEY").map_err(|_| Error::Store)?)?;
        preflight(&db)?;
        let setup = if fresh(&db)? {
            Some(super::bootstrap::setup_key()?)
        } else {
            policy::require_owner(&db)?;
            vault.verify_enrollment(&db)?;
            None
        };
        Ok(Self { db: Mutex::new(db), vault, setup, capacity: Arc::new(tokio::sync::Semaphore::new(8)) })
    }
}
