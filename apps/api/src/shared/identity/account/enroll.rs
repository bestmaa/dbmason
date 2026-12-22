use super::super::{Error, Reply, Result, Vault, factor, proof};
use rusqlite::Connection;

pub fn finish(
    db: &Connection,
    vault: &Vault,
    user: i64,
    digest: &[u8; 32],
    password: &str,
    challenge: &str,
    code: &str,
) -> Result<Reply> {
    proof::authenticate(db, vault, user, password, "")?;
    let pending = vault.open(&format!("pending:{}", hex::encode(digest)), challenge)?;
    let (started, secret) = pending.split_once(':').ok_or(Error::Denied)?;
    let now: i64 = db.query_row("SELECT unixepoch()", [], |r| r.get(0))?;
    if !(0..300).contains(&(now - started.parse::<i64>().map_err(|_| Error::Denied)?)) {
        return Err(Error::Denied);
    }
    let Ok(counter) = factor::verify(secret.to_owned(), code, -1, now) else {
        return proof::failed_factor(db, user);
    };
    super::confirm::enable(db, vault, user, secret, counter)
}
