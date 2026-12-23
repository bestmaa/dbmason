use super::super::{Connection, Reference, Result};
use rusqlite::Row;

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct Item {
    connection: Reference,
    database: String,
    favorite: bool,
    recent_at: Option<i64>,
}

fn parse(row: &Row<'_>) -> rusqlite::Result<Item> {
    Ok(Item {
        connection: Reference { id: row.get(0)?, revision: row.get(1)? },
        database: row.get(2)?,
        favorite: row.get(3)?,
        recent_at: row.get(4)?,
    })
}

pub(super) fn select(db: &Connection, owner: i64, clause: &str) -> Result<Vec<Item>> {
    let sql = format!(
        "SELECT connection_id,revision,database_name,favorite,recent_at FROM workspace_locations WHERE owner_id=? AND {clause}"
    );
    let mut statement = db.prepare(&sql)?;
    Ok(statement.query_map([owner], parse)?.collect::<rusqlite::Result<_>>()?)
}
