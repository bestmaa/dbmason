use super::super::{Connection, Error, Location, Result};
use rusqlite::OptionalExtension;

pub(super) fn run(db: &Connection, owner: i64, location: &Location) -> Result<()> {
    let favorite: Option<bool> = db.query_row("SELECT favorite FROM workspace_locations WHERE owner_id=? AND connection_id=? AND revision=? AND database_name=?", location.key(owner), |row| row.get(0)).optional()?;
    if favorite == Some(true) {
        return Ok(());
    }
    if favorite.is_none() {
        return Err(Error::Conflict);
    }
    let count: i64 = db.query_row(
        "SELECT count(*) FROM workspace_locations WHERE owner_id=? AND favorite=1",
        [owner],
        |row| row.get(0),
    )?;
    if count >= 50 {
        return Err(Error::Busy);
    }
    if db.execute("UPDATE workspace_locations SET favorite=1 WHERE owner_id=? AND connection_id=? AND revision=? AND database_name=?", location.key(owner))? != 1 {
        return Err(Error::Conflict);
    }
    Ok(())
}
