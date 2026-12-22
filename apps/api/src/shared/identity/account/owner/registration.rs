use super::super::super::{Error, Result, password};
use rusqlite::{Connection, params};
pub fn insert(db: &Connection, name: &str, email: &str, password: &str) -> Result<i64> {
    let email = email.trim().to_lowercase();
    let name = name.trim();
    if name.is_empty()
        || name.len() > 128
        || email.len() > 254
        || email.contains(char::is_whitespace)
        || !matches!(email.split_once('@'),Some((user,domain)) if !user.is_empty() && !domain.is_empty() && !domain.contains('@'))
        || password.chars().count() < 12
    {
        return Err(Error::Invalid);
    }
    let hash = password::hash(password)?;
    if db.execute(
        "INSERT INTO users(name,email,password_format,hash,created_at,updated_at)
       VALUES (?,?,'argon2id',?,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP) ON CONFLICT(email) DO NOTHING",
        params![name, email, hash],
    )? == 0
    {
        return Err(Error::Conflict);
    }
    let id = db.last_insert_rowid();
    Ok(id)
}
