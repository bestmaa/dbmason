use super::super::{Connection, Error, Kind, Result, row};
use super::Save;

pub(super) fn record(db: &Connection, owner: i64, id: String, now: i64, save: &Save) -> Result<row::Record> {
    let expires_at = save.retention_days.map(|days| now + i64::from(days) * 86400);
    if let Some(previous) = &save.previous {
        let mut item = row::load(db, owner, Kind::Saved, &previous.id)?;
        if item.version != previous.version {
            return Err(Error::Conflict);
        }
        item.version = item.version.checked_add(1).ok_or(Error::Conflict)?;
        item.updated_at = now;
        item.expires_at = expires_at;
        return Ok(item);
    }
    let saved: i64 =
        db.query_row("SELECT count(*) FROM query_items WHERE owner_id=? AND kind='saved'", [owner], |r| {
            r.get(0)
        })?;
    if saved >= 50 {
        return Err(Error::Busy);
    }
    Ok(row::Record::new(id, now, expires_at))
}
