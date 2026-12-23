use super::{Connection, Result};
use rusqlite::OptionalExtension;

pub fn epoch(db: &Connection, owner: i64) -> Result<i64> {
    let current = db
        .query_row("SELECT epoch FROM workspace_location_preferences WHERE owner_id=?", [owner], |row| {
            row.get(0)
        })
        .optional()?;
    Ok(current.unwrap_or(0))
}

pub fn advance(db: &Connection, owner: i64) -> Result<()> {
    db.execute(
        "INSERT INTO workspace_location_preferences(owner_id,epoch) VALUES(?,1)
        ON CONFLICT(owner_id) DO UPDATE SET epoch=epoch+1",
        [owner],
    )?;
    Ok(())
}
