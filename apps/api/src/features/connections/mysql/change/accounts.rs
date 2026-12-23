mod verify;
use super::{Change, Context, Db, Error, Kind, Result, Value, check, dependencies, json, mutate, plan};
pub async fn apply(db: &mut Db, ctx: &Context<'_>, c: &Change) -> Result<Value> {
    let before = check::account(db, c).await?;
    if c.creating() == before.is_some() {
        return Err(Error::Conflict);
    }
    if let Some((_, _, protected)) = &before {
        if *protected != 0 {
            return Err(Error::Forbidden);
        }
        if c.kind == Kind::DropLogin {
            let deps = dependencies::list(db, c).await?;
            if !deps.is_empty() {
                return Ok(plan::blocked(deps));
            }
        }
    }
    if let Some(preview) = ctx.preview(&json!(before)).await? {
        return Ok(preview);
    }
    let password = mutate::apply(db, c).await?;
    ctx.stage.applied();
    let after = check::account(db, c).await?;
    verify::result(c.kind, before, after)?;
    Ok(plan::verified(password))
}
