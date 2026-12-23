mod lookup;
use super::{
    AssertSqlSafe, Change, Context, Db, Error, Result, Value, check, ident, json, plan, query, query_scalar,
};

pub async fn create(db: &mut Db, ctx: &Context<'_>, c: &Change) -> Result<Value> {
    lookup::available(db, &c.name).await?;
    let mut state = json!(null);
    let mut sql = format!("CREATE DATABASE {}", ident(&c.name));
    if let Some(role) = &c.owner {
        let info = check::role(db, role).await?.ok_or(Error::Conflict)?;
        if info.2 {
            return Err(Error::Forbidden);
        }
        check::inspect(db, ctx.ip, ctx.secret, &ctx.secret.target.database, &info.0).await?;
        state = json!(info);
        sql.push_str(&format!(" OWNER {}", ident(role)));
    }
    if let Some(preview) = ctx.preview(&state).await? {
        return Ok(preview);
    }
    query(AssertSqlSafe(sql)).execute(&mut *db).await?;
    ctx.stage.applied();
    let expected = c.owner.as_ref().unwrap_or(&ctx.secret.target.username);
    if lookup::owner(db, &c.name).await?.as_ref() != Some(expected) {
        return Err(Error::Remote);
    }
    Ok(plan::verified(None))
}
