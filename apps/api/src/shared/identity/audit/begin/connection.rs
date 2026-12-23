use super::{Event, Result};
use rusqlite::{Connection, OptionalExtension};
impl Event {
    pub(super) fn lookup(&mut self, db: &Connection, id: String) -> Result<()> {
        let sql = "SELECT id,engine FROM connections WHERE public_id=?";
        if let Some((key, engine)) = db.query_row(sql, [id], |r| Ok((r.get(0)?, r.get(1)?))).optional()? {
            self.connection = Some(key);
            self.engine = engine;
        }
        Ok(())
    }
}
