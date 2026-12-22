use super::super::Result;
use rusqlite::Connection;
pub fn revoke(db: &Connection, id: i64) -> Result<()> {
    db.execute("DELETE FROM sessions WHERE user_id=?", [id])?;
    Ok(())
}
