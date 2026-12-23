use super::{Context, Db, Error, Result, Value, account, json, target};
use crate::features::connections::mysql::change::check;
pub async fn user(db: &mut Db, ctx: &Context<'_>) -> Result<Value> {
    let r = ctx.request;
    let key = check::lookup(db, &r.user, Some(&r.host)).await?.ok_or(Error::Forbidden)?;
    if key.2 != 0 {
        return Err(Error::Forbidden);
    }
    let target = target::build(r, &r.steps[0]);
    let u = account::read(db, &target, &ctx.session.secret).await?;
    if u["locked"] != false
        || u["restricted"] != false
        || u["global"] != ""
        || u["delegates"] != false
        || u["defaultRole"] != false
        || u["dynamic"] != false
        || u["same"] != false
    {
        return Err(Error::Forbidden);
    }
    Ok(json!([key, u]))
}
