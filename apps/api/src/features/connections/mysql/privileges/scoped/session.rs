use super::{
    Connection, Context, Db, Duration, Error, Inventory, Result, options, query_scalar, read, timeout,
};
pub async fn prepare(ctx: &Context<'_>) -> Result<(Db, Inventory)> {
    timeout(Duration::from_secs(10), open(ctx)).await.map_err(|_| Error::Timeout)?
}
async fn open(ctx: &Context<'_>) -> Result<(Db, Inventory)> {
    let mut db = Db::connect_with(&options::build(ctx.ip, &ctx.session.secret)).await?;
    if ctx.request.confirm.is_some() {
        let locked: i64 =
            query_scalar("SELECT GET_LOCK(SHA2(?,256),1)").bind(&ctx.request.user).fetch_one(&mut db).await?;
        if locked != 1 {
            return Err(Error::Busy);
        }
    }
    let state = read::inspect(&mut db, ctx).await?;
    Ok((db, state))
}
