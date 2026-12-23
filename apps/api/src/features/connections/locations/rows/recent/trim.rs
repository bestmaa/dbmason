use super::{Connection, Result};

const OVERFLOW: &str = "SELECT connection_id,revision,database_name FROM workspace_locations
    WHERE owner_id=?1 AND recent_at IS NOT NULL ORDER BY recent_at DESC,connection_id,revision,database_name LIMIT -1 OFFSET 20";

pub(super) fn run(db: &Connection, owner: i64) -> Result<()> {
    let remove = format!(
        "DELETE FROM workspace_locations WHERE owner_id=?1 AND favorite=0 AND (connection_id,revision,database_name) IN ({OVERFLOW})"
    );
    db.execute(&remove, [owner])?;
    let keep = format!(
        "UPDATE workspace_locations SET recent_at=NULL WHERE owner_id=?1 AND favorite=1 AND (connection_id,revision,database_name) IN ({OVERFLOW})"
    );
    db.execute(&keep, [owner])?;
    Ok(())
}
