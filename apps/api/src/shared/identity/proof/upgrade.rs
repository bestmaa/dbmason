use super::super::{Result, password};
use rusqlite::{Connection, params};
pub fn save(db: &Connection, id: i64, password: &str, enabled: bool, format: &str) -> Result<()> {
    if format == "payload" {
        let hash = password::hash(password)?;
        db.execute(
            "UPDATE users SET password_format='argon2id',hash=?,salt=NULL WHERE id=?",
            params![hash, id],
        )?;
    }
    db.execute("UPDATE users SET login_attempts=0,lock_until=NULL WHERE id=?", [id])?;
    if enabled {
        db.execute(
            "UPDATE users SET two_factor_failed_attempts=0,two_factor_locked_until=NULL WHERE id=?",
            [id],
        )?;
    }
    Ok(())
}
