mod enable;
use super::{Connection, Location, Result};

pub fn set_favorite(db: &Connection, owner: i64, location: &Location, enabled: bool) -> Result<()> {
    if enabled {
        return enable::run(db, owner, location);
    }
    db.execute("DELETE FROM workspace_locations WHERE owner_id=? AND connection_id=? AND revision=? AND database_name=? AND recent_at IS NULL", location.key(owner))?;
    db.execute("UPDATE workspace_locations SET favorite=0 WHERE owner_id=? AND connection_id=? AND revision=? AND database_name=?", location.key(owner))?;
    Ok(())
}
