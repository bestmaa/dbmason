use super::super::{Error, Reply, Result, Vault, random};
use rusqlite::{Connection, params};
pub fn enable(db: &Connection, vault: &Vault, user: i64, secret: &str, counter: i64) -> Result<Reply> {
    let codes = (0..8).map(|_| random::<10>().map(hex::encode_upper)).collect::<Result<Vec<_>>>()?;
    let hashes = codes.iter().map(|code| vault.recovery_hash(code)).collect::<Result<Vec<_>>>()?;
    let encoded = serde_json::to_string(&hashes).map_err(|_| Error::Store)?;
    let sealed = vault.seal(&format!("user:{user}"), secret)?;
    db.execute(
        "UPDATE users SET two_factor_enabled=1,two_factor_secret=?,two_factor_last_counter=?,
        two_factor_recovery_code_hashes=?,two_factor_failed_attempts=0,two_factor_locked_until=NULL,
        updated_at=CURRENT_TIMESTAMP WHERE id=?",
        params![sealed, counter, encoded, user],
    )?;
    super::sessions::revoke(db, user)?;
    Ok(Reply::Codes(codes))
}
