use super::{Connection, Error, Result};
use rusqlite::OpenFlags;
pub fn acquire(path: std::ffi::OsString) -> Result<(std::fs::File, Connection)> {
    let lease = std::fs::OpenOptions::new().write(true).read(true).open(&path).map_err(|_| Error::Store)?;
    lease.try_lock().map_err(|_| Error::Store)?;
    let db = Connection::open_with_flags(
        path,
        OpenFlags::SQLITE_OPEN_READ_WRITE | OpenFlags::SQLITE_OPEN_NOFOLLOW,
    )?;
    db.execute_batch("PRAGMA trusted_schema=OFF; PRAGMA foreign_keys=ON; PRAGMA synchronous=FULL")?;
    Ok((lease, db))
}
