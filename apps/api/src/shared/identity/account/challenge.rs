use super::super::{Reply, Result, Vault, factor, proof};
use rusqlite::Connection;
use serde_json::json;
pub fn prepare(
    db: &Connection,
    vault: &Vault,
    user: i64,
    digest: &[u8; 32],
    password: &str,
) -> Result<Reply> {
    proof::authenticate(db, vault, user, password, "")?;
    let secret = factor::generate()?;
    let now: i64 = db.query_row("SELECT unixepoch()", [], |r| r.get(0))?;
    let challenge = vault.seal(&format!("pending:{}", hex::encode(digest)), &format!("{now}:{secret}"))?;
    Ok(Reply::Data(json!({"secret":secret,"challenge":challenge})))
}
