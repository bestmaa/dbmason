mod trim;
use super::{Connection, Location, Result};
use rusqlite::params;

pub fn record_recent(db: &Connection, owner: i64, location: &Location, now: i64) -> Result<()> {
    let sql = "INSERT INTO workspace_locations(owner_id,connection_id,revision,database_name,recent_at) VALUES(?,?,?,?,?)
        ON CONFLICT(owner_id,connection_id,revision,database_name) DO UPDATE SET recent_at=excluded.recent_at";
    db.execute(
        sql,
        params![owner, location.connection.id, location.connection.revision, location.database, now],
    )?;
    trim::run(db, owner)
}

pub fn clear_recent(db: &Connection, owner: i64) -> Result<()> {
    db.execute("DELETE FROM workspace_locations WHERE owner_id=? AND favorite=0", [owner])?;
    db.execute("UPDATE workspace_locations SET recent_at=NULL WHERE owner_id=? AND favorite=1", [owner])?;
    Ok(())
}
