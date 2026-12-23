use super::super::Connection;
use super::{Kind, Result, Vault};

pub fn preflight(db: &Connection) -> Result<()> {
    let vault = Vault::load()?;
    let mut statement = db.prepare("SELECT owner_id,kind,id,version,envelope FROM query_items")?;
    let mut rows = statement.query([])?;
    while let Some(row) = rows.next()? {
        let kind = Kind::parse(&row.get::<_, String>(1)?)?;
        let id: String = row.get(2)?;
        let envelope: String = row.get(4)?;
        vault.open(row.get(0)?, kind, &id, row.get(3)?, &envelope)?;
    }
    Ok(())
}
