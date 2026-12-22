use super::{Result, Vault};
use rusqlite::Connection;

impl Vault {
    pub fn verify_enrollment(&self, db: &Connection) -> Result<()> {
        let mut statement =
            db.prepare("SELECT id,two_factor_secret FROM users WHERE two_factor_enabled=1")?;
        let mut rows = statement.query([])?;
        while let Some(row) = rows.next()? {
            let id: i64 = row.get(0)?;
            let envelope: String = row.get(1)?;
            self.open(&format!("user:{id}"), &envelope)?;
        }
        Ok(())
    }
}
