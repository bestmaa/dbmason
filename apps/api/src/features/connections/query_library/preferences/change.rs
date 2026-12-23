use super::{Connection, Result, Value, json};

pub fn bump(db: &Connection, owner: i64) -> Result<()> {
    db.execute(
        "INSERT INTO query_preferences(owner_id,epoch) VALUES(?,1)
      ON CONFLICT(owner_id) DO UPDATE SET epoch=epoch+1",
        [owner],
    )?;
    Ok(())
}

pub fn clear(db: &Connection, owner: i64) -> Result<Value> {
    db.execute("DELETE FROM query_items WHERE owner_id=? AND kind='history'", [owner])?;
    bump(db, owner)?;
    Ok(json!({"ok":true}))
}
