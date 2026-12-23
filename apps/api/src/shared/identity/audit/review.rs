mod projection;
mod query;
use super::{Arc, Error, Reason, Result, Store, fingerprint};
use serde_json::{Value, json};
pub async fn page(store: &Arc<Store>, token: &str, view: &str, before: i64) -> Result<Value> {
    let missing = match view {
        "all" => false,
        "missing" => true,
        _ => return Err(Error::Invalid),
    };
    store
        .authorized(token, move |db, actor| {
            if !actor.manage {
                return Err(Error::Forbidden);
            }
            let mut stmt = db.prepare(query::PAGE)?;
            let rows = stmt.query_map((before, missing), projection::row)?;
            let mut events = rows.collect::<rusqlite::Result<Vec<_>>>()?;
            let more = events.len() > 50;
            events.truncate(50);
            Ok(json!({"events":events,"more":more}))
        })
        .await
}
