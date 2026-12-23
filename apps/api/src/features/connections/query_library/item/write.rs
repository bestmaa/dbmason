use super::{Connection, Error, Kind, Result, row::Record};
use rusqlite::params;

pub fn insert(db: &Connection, owner: i64, kind: Kind, item: &Record) -> Result<()> {
    let sql = "INSERT INTO query_items(id,owner_id,kind,version,envelope,created_at,updated_at,expires_at) VALUES(?,?,?,?,?,?,?,?)";
    let binding = params![
        item.id,
        owner,
        kind.name(),
        item.version,
        item.envelope,
        item.created_at,
        item.updated_at,
        item.expires_at
    ];
    if db.execute(sql, binding)? != 1 {
        return Err(Error::Store);
    }
    Ok(())
}

pub fn update(db: &Connection, owner: i64, previous: i64, item: &Record) -> Result<()> {
    let sql = "UPDATE query_items SET version=?,envelope=?,updated_at=?,expires_at=? WHERE owner_id=? AND kind='saved' AND id=? AND version=?";
    let binding =
        params![item.version, item.envelope, item.updated_at, item.expires_at, owner, item.id, previous];
    if db.execute(sql, binding)? != 1 {
        return Err(Error::Conflict);
    }
    Ok(())
}
