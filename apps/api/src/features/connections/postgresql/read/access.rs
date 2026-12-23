use super::{Db, Error, Output, Result, Session, Value, check, fetch, query_as};
const CATALOG: &str = "SELECT n.nspname::text,c.relname::text FROM pg_class c
 JOIN pg_namespace n ON c.relnamespace=n.oid WHERE c.relkind='r' AND left(n.nspname,3)<>'pg_'
 AND n.nspname<>'information_schema' AND has_schema_privilege(n.oid,'USAGE')
 AND has_any_column_privilege(c.oid,'SELECT') ORDER BY 1,2 LIMIT 501";
pub async fn read(db: &mut Db, ctx: &Session<'_>) -> Result<Value> {
    let r = ctx.request;
    check(db, &r.user, &r.database, true).await.map_err(|_| Error::Forbidden)?;
    if let super::Operation::Explore(page) = &r.operation {
        return super::explore::run(db, page).await;
    }
    if let Some(plan) = &ctx.plan {
        if matches!(r.operation, super::Operation::Structure { .. } | super::Operation::Relationships { .. })
        {
            let links = matches!(r.operation, super::Operation::Relationships { .. });
            return super::metadata::run(db, plan, links).await;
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
