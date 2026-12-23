use super::{AssertSqlSafe, Change, Context, Db, Error, Executor, Result, Value, json, plan, query_scalar};
async fn find(db: &mut Db, name: &str) -> Result<Option<String>> {
    Ok(query_scalar("SELECT DEFAULT_CHARACTER_SET_NAME FROM information_schema.schemata WHERE schema_name=?")
        .bind(name)
        .fetch_optional(db)
        .await?)
}
pub async fn create(db: &mut Db, ctx: &Context<'_>, c: &Change) -> Result<Value> {
    if matches!(
        c.name.to_ascii_lowercase().as_str(),
        "mysql" | "sys" | "information_schema" | "performance_schema"
    ) {
        return Err(Error::Forbidden);
    }
    if find(db, &c.name).await?.is_some() {
        return Err(Error::Conflict);
    }
    if let Some(preview) = ctx.preview(&json!(null)).await? {
        return Ok(preview);
    }
    let name = c.name.replace('`', "``");
    db.execute(AssertSqlSafe(format!("CREATE DATABASE `{name}` CHARACTER SET utf8mb4"))).await?;
    ctx.stage.applied();
    if find(db, &c.name).await?.as_deref() != Some("utf8mb4") {
        return Err(Error::Remote);
    }
    Ok(plan::verified(None))
}
