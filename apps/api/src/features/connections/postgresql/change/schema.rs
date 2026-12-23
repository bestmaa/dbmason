mod create;
mod inventory;
use super::{
    AssertSqlSafe, Connection, Db, Error, Result, Value, ident, json, query, query_as, query_scalar, session,
};
use crate::features::connections::grants::schemas::{Context, Create, Ticket};
pub async fn run(ctx: &Context<'_>, ticket: Option<Ticket>) -> Result<Value> {
    let r = ctx.request;
    let mut db = session::connect(ctx.ip, &ctx.session.secret, &r.database).await?;
    let mut tx = db.begin().await?;
    if ticket.is_none() {
        query("SET TRANSACTION READ ONLY").execute(&mut *tx).await?;
    }
    query("SET LOCAL statement_timeout=3000").execute(&mut *tx).await?;
    query("SET LOCAL lock_timeout=1500").execute(&mut *tx).await?;
    let Some(c) = &r.create else {
        return inventory::list(&mut tx, r.after.as_deref()).await;
    };
    let result = create::run(&mut tx, ctx, c, ticket).await?;
    if result["status"] == "verified" {
        ctx.check().await?;
        tx.commit().await?;
    }
    Ok(result)
}
