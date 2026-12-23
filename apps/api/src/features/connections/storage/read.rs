mod row;
mod verify;
use super::{Connection, Error, Record, Reference, Result, Value, json};
use rusqlite::OptionalExtension;
pub use verify::preflight;

const SELECT: &str = "SELECT c.*,e.envelope FROM connections c JOIN credential_envelopes e USING(public_id)";

pub fn load(db: &Connection, reference: &Reference) -> Result<Record> {
    let query = format!("{SELECT} WHERE c.public_id=?");
    let record = db.query_row(&query, [&reference.id], row::parse).optional()?.ok_or(Error::Conflict)?;
    if record.revision()? != reference.revision {
        return Err(Error::Conflict);
    }
    Ok(record)
}

pub fn list(db: &Connection, manage: bool, read: bool) -> Result<Value> {
    let query = format!("{SELECT} ORDER BY c.name,c.id LIMIT 201");
    let mut statement = db.prepare(&query)?;
    let mut records = Vec::new();
    for row in statement.query_map([], row::parse)? {
        records.push(row?.view(manage, read)?);
    }
    let truncated = records.len() > 200;
    records.truncate(200);
    Ok(json!({"connections":records,"truncated":truncated}))
}
