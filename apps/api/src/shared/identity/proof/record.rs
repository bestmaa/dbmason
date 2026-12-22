use super::{Connection, Error, OptionalExtension, Result};

pub struct Record {
    pub format: String,
    pub hash: String,
    pub salt: Option<String>,
    pub enabled: bool,
}

pub fn unlocked(db: &Connection, id: i64) -> Result<Record> {
    let row = db
        .query_row(
            "SELECT password_format,hash,salt,two_factor_enabled FROM users
         WHERE id=? AND suspended_at IS NULL
         AND (lock_until IS NULL OR unixepoch(lock_until)<=unixepoch())
         AND (two_factor_locked_until IS NULL OR unixepoch(two_factor_locked_until)<=unixepoch())",
            [id],
            |row| {
                Ok(Record { format: row.get(0)?, hash: row.get(1)?, salt: row.get(2)?, enabled: row.get(3)? })
            },
        )
        .optional()?;
    row.ok_or(Error::Denied)
}
