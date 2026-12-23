use super::super::item;
use super::{Connection, Result, Value, settings};

pub fn set(db: &Connection, owner: i64, enabled: bool, days: u32, now: i64) -> Result<Value> {
    db.execute(
        "INSERT INTO query_preferences(owner_id,history_enabled,epoch,retention_days) VALUES(?,?,1,?)
      ON CONFLICT(owner_id) DO UPDATE SET history_enabled=excluded.history_enabled,epoch=epoch+1,
      retention_days=excluded.retention_days",
        (owner, enabled, days),
    )?;
    db.execute(
        "UPDATE query_items SET expires_at=min(expires_at,created_at+?) WHERE owner_id=? AND kind='history'",
        (i64::from(days) * 86400, owner),
    )?;
    item::prune(db, owner, now)?;
    settings(db, owner)
}
