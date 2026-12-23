use super::{Context, Db, Duration, Error, Inventory, Result, read, statement, timeout};
use sqlx::{AssertSqlSafe, Executor};
pub async fn one(db: &mut Db, ctx: &Context<'_>, i: usize, expected: &mut Inventory) -> Result<()> {
    let event = ctx.intent(i).await?;
    let outcome = timeout(Duration::from_secs(5), async {
        let s = &ctx.request.steps[i];
        if read::inspect(db, ctx).await? != *expected {
            return Err(Error::Conflict);
        }
        ctx.check().await?;
        let sql = statement::build(ctx.request, s);
        db.execute(AssertSqlSafe(sql)).await?;
        expected.advance(s);
        if read::inspect(db, ctx).await? != *expected {
            return Err(Error::Conflict);
        }
        Ok(())
    })
    .await
    .unwrap_or(Err(Error::Timeout));
    ctx.record(event, outcome.is_ok()).await?;
    outcome
}
