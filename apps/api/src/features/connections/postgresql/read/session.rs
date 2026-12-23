use super::configure;
use super::{Connection, Db, Error, Result, Session, check, options, query_scalar};
pub async fn preflight(ctx: &Session<'_>) -> Result<()> {
    let r = ctx.request;
    let opts = options::build(ctx.ip, ctx.admin).database(&r.database);
    let mut db = Db::connect_with(&opts).await?;
    let mut tx = db.begin().await?;
    configure(&mut tx).await?;
    let user: String = query_scalar("SELECT current_user::text").fetch_one(&mut *tx).await?;
    if user != ctx.admin.target.username {
        return Err(Error::Forbidden);
    }
    let result = check(&mut tx, &r.user, &r.database, false).await;
    tx.rollback().await?;
    result.map_err(|_| Error::Forbidden)
}
