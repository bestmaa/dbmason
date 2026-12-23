use super::{Connection, Db, Result, Session, Value, access, configure, options, session};

pub async fn run(ctx: &Session<'_>) -> Result<Value> {
    session::preflight(ctx).await?;
    let mut db = Db::connect_with(&options::build(ctx.ip, &ctx.reader)).await?;
    let mut tx = db.begin().await?;
    configure(&mut tx).await?;
    let result = access::read(&mut tx, ctx).await;
    tx.rollback().await?;
    result
}
