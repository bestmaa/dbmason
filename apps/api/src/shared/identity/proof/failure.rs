use super::{Connection, Error, Result};
pub fn failed_factor<T>(db: &Connection, id: i64) -> Result<T> {
    db.execute("UPDATE users SET
        two_factor_failed_attempts=CASE WHEN two_factor_locked_until IS NULL THEN two_factor_failed_attempts+1 ELSE 1 END,
        two_factor_locked_until=CASE WHEN two_factor_locked_until IS NULL AND two_factor_failed_attempts>=4
        THEN datetime('now','+10 minutes') END WHERE id=?",[id])?;
    Err(Error::Attempt)
}
