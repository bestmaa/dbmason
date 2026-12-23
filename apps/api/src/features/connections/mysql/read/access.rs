use super::{Db, Error, Output, Result, Session, Value, check, fetch, query_as};
const CATALOG: &str = "SELECT TABLE_SCHEMA,TABLE_NAME FROM information_schema.tables
 WHERE TABLE_SCHEMA=DATABASE() AND TABLE_TYPE='BASE TABLE' AND ENGINE='InnoDB'
 ORDER BY TABLE_NAME LIMIT 501";
pub async fn read(db: &mut Db, ctx: &Session<'_>) -> Result<Value> {
    let r = ctx.request;
    let host = r.host.as_deref().ok_or(Error::Invalid)?;
    check(db, &r.user, host, &r.database).await.map_err(|_| Error::Forbidden)?;
    if let super::Operation::Explore(page) = &r.operation {
        return super::explore::run(db, page).await;
    }
    if let super::Operation::Completion(completion) = &r.operation {
        return super::completion::run(db, completion).await;
    }
    if let Some(plan) = &ctx.plan {
        if r.operation.metadata() {
            return super::metadata::run(db, plan, &r.operation).await;
        }
        return fetch::run(db, plan).await;
    }
    let mut out = Output::new(vec!["schema".into(), "table".into()], 500);
    let rows: Vec<(String, String)> = query_as(CATALOG).fetch_all(db).await?;
    for (schema, name) in rows {
        out.push(vec![Some(schema), Some(name)])?;
    }
    out.finish()
}
