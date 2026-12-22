use super::{Connection, Error, Result};
use openssl::sha::sha256;
use subtle::ConstantTimeEq;
pub fn fresh(db: &Connection) -> Result<bool> {
    Ok(db.query_row("SELECT setup_completed=0 AND source_revision='fresh' AND NOT EXISTS(SELECT 1 FROM users) FROM migration_history WHERE version=1",[],|row|row.get(0))?)
}
pub fn authorize(db: &Connection, key: &str, setup: Option<[u8; 32]>) -> Result<()> {
    if !fresh(db)? {
        return Err(Error::Conflict);
    }
    if !bool::from(sha256(key.as_bytes()).ct_eq(&setup.ok_or(Error::Denied)?)) {
        return Err(Error::Denied);
    }
    Ok(())
}
pub fn setup_key() -> Result<[u8; 32]> {
    let key = std::env::var("DBMASON_SETUP_KEY").map_err(|_| Error::Store)?;
    if key.len() != 64 || !key.bytes().all(|b| b.is_ascii_hexdigit()) {
        return Err(Error::Store);
    }
    Ok(openssl::sha::sha256(key.as_bytes()))
}
