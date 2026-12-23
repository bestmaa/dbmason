mod databases;
mod verify;
use super::{Change, Context, Db, Error, Kind, Result, Value, check, json, mutate, plan};
pub async fn apply(db: &mut Db, ctx: &Context<'_>, c: &Change) -> Result<Value> {
    let before = check::role(db, &c.name).await?;
    if c.creating() == before.is_some() {
        return Err(Error::Conflict);
    }
    if let Some((oid, _, protected, _)) = &before {
        let deps = check::list(db, oid).await?;
        if c.kind == Kind::DropLogin && !deps.is_empty() {
            return Ok(plan::blocked(deps));
        }
        if *protected {
            return Err(Error::Forbidden);
        }
        check::inspect(db, ctx.ip, ctx.secret, &ctx.secret.target.database, oid).await?;
    }
    let targets = databases::inspect(db, c).await?;
    if let Some(preview) = ctx.preview(&json!([before, targets])).await? {
        return Ok(preview);
    }
    let password = mutate::apply(db, c).await?;
    let after = check::role(db, &c.name).await?;
    verify::result(c.kind, before, after)?;
    Ok(plan::verified(password))
}
