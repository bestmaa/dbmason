use super::SCHEMA;
use rusqlite::Connection;
use std::io::{Error, Result};
pub fn create(path: &std::path::Path) -> Result<()> {
    let db = Connection::open(path).map_err(|_| Error::other("Store unavailable"))?;
    let record = "INSERT INTO migration_history(version,source_revision,setup_completed)
                  VALUES(1,'fresh',0); COMMIT;";
    db.execute_batch("PRAGMA synchronous=FULL;BEGIN IMMEDIATE;")
        .and_then(|_| db.execute_batch(SCHEMA))
        .and_then(|_| db.execute_batch(record))
        .map_err(|_| Error::other("Failed to initialize store"))
}
