mod row;
use super::{Context, Db, Error, Inventory, Result, Row, Step, check, query, query_as};
pub(super) use row::read;
pub async fn inspect(db: &mut Db, ctx: &Context<'_>) -> Result<Inventory> {
    let r = ctx.request;
    if r.confirm.is_none() {
        query("SET TRANSACTION READ ONLY").execute(&mut *db).await?;
    } else {
        query("SELECT pg_advisory_xact_lock(hashtext($1))").bind(&r.user).execute(&mut *db).await?;
    }
    let role = check::role(db, &r.user).await?.ok_or(Error::Forbidden)?;
    (!role.2).then_some(()).ok_or(Error::Forbidden)?;
    check::inspect(db, ctx.ip, &ctx.session.secret, &r.database, &role.0).await?;
    let mut rows = Vec::new();
    for step in &r.steps {
        rows.push(read(db, &role.0, step).await?);
    }
    Ok(Inventory { role, rows })
}
