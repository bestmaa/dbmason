mod prepare;
use super::super::{Save, Version, payload::trimmed, preferences};
use super::{Connection, Error, Kind, Payload, Result, Value, Vault, json, write};

pub fn save(db: &Connection, owner: i64, id: String, save: Save, now: i64) -> Result<Value> {
    let mut item = prepare::record(db, owner, id, now, &save)?;
    let payload = Payload { name: trimmed(&save.name).into(), target: save.target, sql: save.sql };
    payload.validate()?;
    payload.target.live(db)?;
    item.envelope = Vault::load()?.seal(owner, Kind::Saved, &item.id, item.version, &payload)?;
    match save.previous {
        Some(Version { version, .. }) => write::update(db, owner, version, &item)?,
        None => write::insert(db, owner, Kind::Saved, &item)?,
    }
    Ok(json!({"item":item.metadata(db, &payload)?}))
}

pub fn delete(db: &Connection, owner: i64, kind: Kind, id: &str, version: i64) -> Result<Value> {
    let sql = "DELETE FROM query_items WHERE owner_id=? AND kind=? AND id=? AND version=?";
    if db.execute(sql, (owner, kind.name(), id, version))? != 1 {
        return Err(Error::Conflict);
    }
    if kind == Kind::History {
        preferences::bump(db, owner)?;
    }
    Ok(json!({"ok":true}))
}
