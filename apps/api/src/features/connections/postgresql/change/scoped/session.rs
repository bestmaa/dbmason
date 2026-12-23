use super::super::session;
use super::{Connection, Context, Db, Duration, Error, Inventory, Result, Tx, query, read, timeout};
pub async fn bounded(db: &mut Db, ctx: &Context<'_>) -> Result<Inventory> {
    timeout(Duration::from_secs(10), read::inspect(db, ctx)).await.map_err(|_| Error::Timeout)?
}
pub async fn begin(db: &mut Db) -> Result<Tx<'_>> {
    Ok(timeout(Duration::from_secs(3), db.begin()).await.map_err(|_| Error::Timeout)??)
}
pub async fn open(ctx: &Context<'_>) -> Result<Db> {
    let mut db = session::connect(ctx.ip, &ctx.session.secret, &ctx.request.database).await?;
    query("SET statement_timeout=3000").execute(&mut db).await?;
    query("SET lock_timeout=1500").execute(&mut db).await?;
    Ok(db)
}
pub async fn fresh(ctx: &Context<'_>) -> Result<Inventory> {
    let mut db = open(ctx).await?;
    let mut tx = db.begin().await?;
    read::inspect(&mut tx, ctx).await
}
