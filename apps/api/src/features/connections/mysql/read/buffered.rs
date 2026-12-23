use super::{Connection, Db, Result, Session, Value, access, configure, options, preflight};

pub async fn run(ctx: &Session<'_>) -> Result<Value> {
    preflight::run(ctx).await?;
    let mut db = Db::connect_with(&options::build(ctx.ip, &ctx.reader)).await?;
    configure(&mut db).await?;
    let mut tx = db.begin().await?;
    let result = access::read(&mut tx, ctx).await;
    tx.rollback().await?;
    result
}
