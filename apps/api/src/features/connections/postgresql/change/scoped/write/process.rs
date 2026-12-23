use super::{AssertSqlSafe, Context, Db, Error, Inventory, Result, check, query, read, statement};
pub async fn one(db: &mut Db, ctx: &Context<'_>, state: &Inventory, i: usize) -> Result<()> {
    let r = ctx.request;
    let step = &r.steps[i];
    let role = check::role(db, &r.user).await?.ok_or(Error::Forbidden)?;
    if role != state.role {
        return Err(Error::Conflict);
    }
    let before = read::read(db, &role.0, step).await?;
    let expected = &state.rows[i];
    if before.identity != expected.identity
        || before.direct != expected.direct
        || before.broader != expected.broader
    {
        return Err(Error::Conflict);
    }
    ctx.check().await?;
    let sql = statement::build(step, &r.database, &r.user);
    query(AssertSqlSafe(sql)).execute(&mut *db).await?;
    if check::role(db, &r.user).await?.as_ref() != Some(&role) {
        return Err(Error::Conflict);
    }
    let after = read::read(db, &role.0, step).await?;
    if after.identity != before.identity || after.direct != step.wanted() || after.broader != before.broader {
        return Err(Error::Remote);
    }
    Ok(())
}
