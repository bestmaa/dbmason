mod dispatch;
mod statement;
use super::{
    Context, Db, Duration, Error, Inventory, Request, Result, Scope, Step, Value, prepare, read, timeout,
};
pub async fn apply(mut db: Db, ctx: &Context<'_>, before: Inventory) -> Value {
    let mut expected = before.clone();
    let mut confirmed = 0;
    let deadline = tokio::time::Instant::now() + Duration::from_secs(12);
    let r = ctx.request;
    for (i, s) in r.steps.iter().enumerate() {
        if tokio::time::Instant::now() >= deadline {
            break;
        }
        if before.direct(s) != s.wanted() && dispatch::one(&mut db, ctx, i, &mut expected).await.is_err() {
            break;
        }
        confirmed = i + 1;
    }
    drop(db);
    let fresh = prepare(ctx).await.ok().map(|(_, state)| state);
    before.report(r, confirmed, fresh)
}
