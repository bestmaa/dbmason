mod item;
use super::{Connection, Result, Value, json};
use item::select;

pub fn list(db: &Connection, owner: i64) -> Result<Value> {
    let favorites = select(db, owner, "favorite=1 ORDER BY database_name,connection_id,revision LIMIT 50")?;
    let recent = select(
        db,
        owner,
        "recent_at IS NOT NULL ORDER BY recent_at DESC,connection_id,revision,database_name LIMIT 20",
    )?;
    Ok(json!({"favorites":favorites,"recent":recent}))
}
