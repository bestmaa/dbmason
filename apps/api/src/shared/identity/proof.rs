mod credentials;
mod factor;
mod failure;
mod record;
mod upgrade;
use super::{Error, Result, Vault, password};

pub use credentials::{issue, login};
pub use failure::failed_factor;
use rusqlite::{Connection, OptionalExtension};
pub fn authenticate(db: &Connection, vault: &Vault, id: i64, password: &str, code: &str) -> Result<()> {
    let record::Record { format, hash, salt, enabled } = record::unlocked(db, id)?;
    if password.is_empty() || !password::verify(password, &hash, salt.as_deref(), &format)? {
        db.execute("UPDATE users SET login_attempts=CASE WHEN lock_until IS NULL THEN login_attempts+1 ELSE 1 END,
          lock_until=CASE WHEN lock_until IS NULL AND login_attempts>=4 THEN datetime('now','+10 minutes') END WHERE id=?",[id])?;
        return Err(Error::Attempt);
    }
    if enabled {
        match factor::check_factor(db, vault, id, code) {
            Err(Error::Denied) => return failed_factor(db, id),
            result => result?,
        }
    }
    upgrade::save(db, id, password, enabled, &format)
}
