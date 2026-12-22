use super::super::{Reply, Result, Vault, proof};
use rusqlite::Connection;
pub fn remove(db: &Connection, vault: &Vault, user: i64, password: &str, code: &str) -> Result<Reply> {
    proof::authenticate(db, vault, user, password, code)?;
    db.execute("UPDATE users SET two_factor_enabled=0,two_factor_secret=NULL,
                two_factor_last_counter=NULL,two_factor_recovery_code_hashes='[]',updated_at=CURRENT_TIMESTAMP WHERE id=?",[user])?;
    super::sessions::revoke(db, user)?;
    Ok(Reply::Clear)
}
