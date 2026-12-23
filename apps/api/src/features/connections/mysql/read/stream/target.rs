mod identity;
mod stop;
use super::super::{Connection, Db, Error, Result, Session, options, preflight};

pub struct Control {
    db: Db,
    id: i64,
    marker: String,
}

pub async fn open(ctx: &Session<'_>) -> Result<(Db, Control)> {
    preflight::run(ctx).await?;
    let opts = options::build(ctx.ip, &ctx.reader);
    let mut db = Db::connect_with(&opts).await?;
    let id = identity::id(&mut db, ctx).await?;
    let marker = identity::claim(&mut db).await?;
    let mut control = Db::connect_with(&opts).await?;
    if identity::id(&mut control, ctx).await? == id {
        return Err(Error::Remote);
    }
    let mut target = Control { db: control, id, marker };
    if target.owner().await? != Some(id) {
        return Err(Error::Remote);
    }
    Ok((db, target))
}
