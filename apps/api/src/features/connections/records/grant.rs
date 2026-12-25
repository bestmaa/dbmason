use super::{Error, Operation, Reference, Request, Result};
use serde::Deserialize;
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Grant {
    actor: i64,
    connection: Reference,
    database: String,
    schema: String,
    table: String,
    user: String,
    operations: Vec<Operation>,
}
pub fn actors(r: &Request) -> Result<Vec<i64>> {
    let raw = std::env::var("DBMASON_RECORD_GRANTS").map_err(|_| Error::Forbidden)?;
    let grants: Vec<Grant> = serde_json::from_str(&raw).map_err(|_| Error::Forbidden)?;
    Ok(grants
        .into_iter()
        .filter(|g| {
            g.connection == r.connection
                && (&g.database, &g.schema, &g.table) == (&r.database, &r.schema, &r.table)
                && g.user == r.user
                && g.operations.contains(&r.operation)
        })
        .map(|g| g.actor)
        .collect())
}
