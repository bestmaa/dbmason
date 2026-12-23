mod process;
mod send;
mod statement;
use super::{
    AssertSqlSafe, Connection, Context, Db, Duration, Error, Inventory, Result, Scope, Step, Tx, Value,
    check, ident, query, read, timeout,
};
pub async fn apply(tx: Tx<'_>, ctx: &Context<'_>, before: Inventory) -> Value {
    let limit = Duration::from_secs(10);
    let sent = timeout(limit, send::send(tx, ctx, &before)).await.ok().and_then(Result::ok);
    let after = timeout(limit, super::session::fresh(ctx)).await.ok().and_then(Result::ok);
    before.report(ctx.request, sent, after)
}
