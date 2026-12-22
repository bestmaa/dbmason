use super::super::{Error, Reply, Result, Vault, password, random};
use super::authenticate;
use openssl::sha::sha256;
use rusqlite::{Connection, OptionalExtension, params};
pub fn login(db: &Connection, vault: &Vault, email: &str, password: &str, code: &str) -> Result<Reply> {
    let id = db
        .query_row("SELECT id FROM users WHERE email=? AND suspended_at IS NULL", [email.trim()], |row| {
            row.get::<_, i64>(0)
        })
        .optional()?;
    let Some(id) = id else {
        password::hash(password)?;
        return Err(Error::Denied);
    };
    authenticate(db, vault, id, password, code)?;
    issue(db, id)
}

pub fn issue(db: &Connection, id: i64) -> Result<Reply> {
    let token = hex::encode(random::<32>()?);
    db.execute("DELETE FROM sessions WHERE expires_at<=unixepoch()", [])?;
    db.execute(
        "INSERT INTO sessions(token_digest,user_id,created_at,expires_at,reauthenticated_at)
        VALUES (?,?,unixepoch(),unixepoch()+900,unixepoch())",
        params![sha256(token.as_bytes()), id],
    )?;
    Ok(Reply::Session(token))
}
