mod browse;
mod metadata;
mod mutation;
mod row;
mod write;
use super::{Connection, Error, Kind, Payload, Result, Value, Vault, json};
pub use browse::{list, open};
pub use mutation::{delete, save};
pub use row::Record;
pub use write::insert;

pub fn prune(db: &Connection, owner: i64, now: i64) -> Result<()> {
    db.execute("DELETE FROM query_items WHERE owner_id=? AND expires_at<=?", (owner, now))?;
    Ok(())
}

pub fn trim_history(db: &Connection, owner: i64) -> Result<()> {
    db.execute("DELETE FROM query_items WHERE owner_id=?1 AND kind='history' AND id IN
        (SELECT id FROM query_items WHERE owner_id=?1 AND kind='history' ORDER BY updated_at DESC,id DESC LIMIT -1 OFFSET 99)", [owner])?;
    Ok(())
}
