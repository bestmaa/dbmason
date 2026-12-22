mod queries;
use super::super::{Context, Db, Error, Result, query_scalar, session};
use queries::{DATABASES, GRANTABLE};
pub async fn inspect(db: &mut Db, ctx: &Context<'_>, oid: &str) -> Result<()> {
    let names: Vec<String> = query_scalar(DATABASES).bind(oid).fetch_all(&mut *db).await?;
    if names.len() > 12 {
        return Err(Error::Forbidden);
    }
    for name in names {
        let mut other;
        let target = if name == ctx.secret.target.database {
            &mut *db
        } else {
            other = session::open(ctx, &name).await?;
            &mut other
        };
        if query_scalar::<_, bool>(GRANTABLE).bind(oid).fetch_one(target).await? {
            return Err(Error::Forbidden);
        }
    }
    Ok(())
}
