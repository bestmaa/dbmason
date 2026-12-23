use super::{Connection, Kind, Result, Value, Vault, json, row};

pub fn list(db: &Connection, owner: i64, kind: Kind, offset: u32) -> Result<Value> {
    let vault = Vault::load()?;
    let sql = format!(
        "{} WHERE owner_id=? AND kind=? AND (expires_at IS NULL OR expires_at>unixepoch())
        ORDER BY updated_at DESC,id DESC LIMIT 26 OFFSET ?",
        row::SELECT
    );
    let mut statement = db.prepare(&sql)?;
    let mut items = Vec::new();
    for record in statement.query_map((owner, kind.name(), offset), row::parse)? {
        let record = record?;
        if items.len() == 25 {
            return Ok(json!({"items":items,"truncated":true}));
        }
        let payload = vault.open(owner, kind, &record.id, record.version, &record.envelope)?;
        items.push(record.metadata(db, &payload)?);
    }
    Ok(json!({"items":items,"truncated":false}))
}

pub fn open(db: &Connection, owner: i64, kind: Kind, id: &str) -> Result<Value> {
    let record = row::load(db, owner, kind, id)?;
    let payload = Vault::load()?.open(owner, kind, id, record.version, &record.envelope)?;
    let mut meta = record.metadata(db, &payload)?;
    meta["sql"] = json!(payload.sql);
    Ok(json!({"item":meta}))
}
