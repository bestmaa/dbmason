use super::{Arc, Error, Request, Result, Store, storage};
use rusqlite::params;
pub async fn record(
    store: &Arc<Store>,
    token: &str,
    r: &Request,
    id: &str,
    outcome: &'static str,
) -> Result<()> {
    let reference = r.connection.clone();
    let target = format!("{}/{}@{}", r.database, r.user, r.host.as_deref().unwrap_or(""));
    let (key, action) = (id.to_owned(), r.operation.action());
    let sql = "INSERT INTO audit_events
 (request_id,action,outcome,target,actor_id,connection_id,created_at,updated_at)
 SELECT ?,?,?,?,?,id,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP FROM connections WHERE public_id=?";
    store
        .authorized(token, move |db, actor| {
            if !actor.catalog {
                return Err(Error::Forbidden);
            }
            storage::load(db, &reference)?;
            let args = params![key, action, outcome, target, actor.id, reference.id];
            (db.execute(sql, args)? == 1).then_some(()).ok_or(Error::Conflict)
        })
        .await
}
