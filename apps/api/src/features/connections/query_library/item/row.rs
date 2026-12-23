mod initialize;
use super::{Connection, Error, Kind, Result};
use rusqlite::{OptionalExtension, Row};

pub struct Record {
    pub id: String,
    pub version: i64,
    pub envelope: String,
    pub created_at: i64,
    pub updated_at: i64,
    pub expires_at: Option<i64>,
}

pub const SELECT: &str = "SELECT id,version,envelope,created_at,updated_at,expires_at FROM query_items";

pub fn parse(row: &Row<'_>) -> rusqlite::Result<Record> {
    Ok(Record {
        id: row.get(0)?,
        version: row.get(1)?,
        envelope: row.get(2)?,
        created_at: row.get(3)?,
        updated_at: row.get(4)?,
        expires_at: row.get(5)?,
    })
}

pub fn load(db: &Connection, owner: i64, kind: Kind, id: &str) -> Result<Record> {
    let sql = format!(
        "{SELECT} WHERE owner_id=? AND kind=? AND id=? AND (expires_at IS NULL OR expires_at>unixepoch())"
    );
    db.query_row(&sql, (owner, kind.name(), id), parse).optional()?.ok_or(Error::Conflict)
}
