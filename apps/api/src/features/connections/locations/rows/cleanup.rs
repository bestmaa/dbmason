use super::{Connection, Error, Location, Reference, Result};

pub fn prune_stale(db: &Connection, owner: i64) -> Result<()> {
    let sql = "SELECT connection_id,revision,database_name FROM workspace_locations WHERE owner_id=?";
    let mut statement = db.prepare(sql)?;
    let locations = statement
        .query_map([owner], |row| {
            Ok(Location {
                connection: Reference { id: row.get(0)?, revision: row.get(1)? },
                database: row.get(2)?,
            })
        })?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    for location in locations {
        match location.live(db, None) {
            Ok(()) => {}
            Err(Error::Invalid | Error::Conflict | Error::Forbidden) => {
                db.execute("DELETE FROM workspace_locations WHERE owner_id=? AND connection_id=? AND revision=? AND database_name=?", location.key(owner))?;
            }
            Err(error) => return Err(error),
        }
    }
    Ok(())
}
