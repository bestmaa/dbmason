use super::super::{Error, Result, Vault, factor};
use rusqlite::{Connection, params};
use subtle::ConstantTimeEq;
pub fn check_factor(db: &Connection, vault: &Vault, id: i64, code: &str) -> Result<()> {
    let (sealed, last, now, hashes) = db.query_row(
        "SELECT two_factor_secret, coalesce(two_factor_last_counter,-1),
        unixepoch(),two_factor_recovery_code_hashes FROM users WHERE id=?",
        [id],
        |r| Ok((r.get::<_, String>(0)?, r.get(1)?, r.get(2)?, r.get::<_, String>(3)?)),
    )?;
    let secret = vault.open(&format!("user:{id}"), &sealed)?;
    if let Ok(counter) = factor::verify(secret, code, last, now) {
        db.execute("UPDATE users SET two_factor_last_counter=? WHERE id=?", params![counter, id])?;
        return Ok(());
    }
    let supplied = vault.recovery_hash(code)?;
    let mut list: Vec<String> = serde_json::from_str(&hashes).map_err(|_| Error::Store)?;
    let before = list.len();
    list.retain(|hash| !bool::from(hash.as_bytes().ct_eq(supplied.as_bytes())));
    if list.len() == before {
        return Err(Error::Denied);
    }
    let updated = serde_json::to_string(&list).map_err(|_| Error::Store)?;
    db.execute("UPDATE users SET two_factor_recovery_code_hashes=? WHERE id=?", params![updated, id])?;
    Ok(())
}
