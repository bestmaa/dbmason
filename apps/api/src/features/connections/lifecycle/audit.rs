use super::{Context, Error, Result, storage};
use rusqlite::params;
pub async fn write(ctx: &Context<'_>, id: &str, status: &'static str) -> Result<()> {
    let request = ctx.request;
    let reference = request.connection.clone();
    let target = serde_json::to_string(&request.change).map_err(|_| Error::Invalid)?;
    let action = format!("lifecycle.{:?}", request.change.kind);
    let request_id = id.to_owned();
    let sql = "INSERT INTO audit_events
        (request_id,action,outcome,target,actor_id,connection_id,created_at,updated_at)
        SELECT ?,?,?,?,?,id,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP FROM connections WHERE public_id=?";
    ctx.store
        .authorized(ctx.token, move |db, actor| {
            if !actor.manage {
                return Err(Error::Forbidden);
            }
            storage::load(db, &reference)?;
            let args = params![request_id, action, status, target, actor.id, reference.id];
            if db.execute(sql, args)? != 1 {
                return Err(Error::Conflict);
            }
            Ok(())
        })
        .await
}
