use super::{Connection, Result, query_library, storage};

pub fn preflight(db: &Connection) -> Result<()> {
    storage::preflight(db)?;
    query_library::preflight(db)
}
