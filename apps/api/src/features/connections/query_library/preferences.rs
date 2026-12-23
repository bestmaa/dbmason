mod change;
mod update;
use super::{Connection, Result, Value, json};
pub use change::{bump, clear};
use rusqlite::OptionalExtension;
pub use update::set;

pub struct Preferences {
    pub enabled: bool,
    pub epoch: i64,
    pub retention_days: u32,
}

pub fn load(db: &Connection, owner: i64) -> Result<Preferences> {
    let found = db
        .query_row(
            "SELECT history_enabled,epoch,retention_days FROM query_preferences WHERE owner_id=?",
            [owner],
            |r| Ok(Preferences { enabled: r.get(0)?, epoch: r.get(1)?, retention_days: r.get(2)? }),
        )
        .optional()?;
    Ok(found.unwrap_or(Preferences { enabled: false, epoch: 0, retention_days: 7 }))
}

pub fn settings(db: &Connection, owner: i64) -> Result<Value> {
    let prefs = load(db, owner)?;
    Ok(json!({"enabled":prefs.enabled,"retentionDays":prefs.retention_days}))
}
