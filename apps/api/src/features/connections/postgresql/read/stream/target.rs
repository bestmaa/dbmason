mod identity;
mod stop;
use super::super::{Connection, Db, Error, Result, Session, options, session};

pub struct Control {
    db: Db,
    pid: i32,
    marker: String,
}

const MATCH: &str = "pid=$1 AND application_name=$2 AND usename=current_user
 AND datname=current_database() AND backend_type='client backend'";

pub async fn open(ctx: &Session<'_>) -> Result<(Db, Control)> {
    session::preflight(ctx).await?;
    let mut random = [0u8; 16];
    getrandom::fill(&mut random).map_err(|_| Error::Store)?;
    let marker = format!("dbmason-read-{}", hex::encode(random));
    let opts = options::build(ctx.ip, &ctx.reader);
    let mut db = Db::connect_with(&opts.clone().application_name(&marker)).await?;
    let pid = identity::pid(&mut db, ctx).await?;
    let mut control = Db::connect_with(&opts).await?;
    if identity::pid(&mut control, ctx).await? == pid || !identity::verify(&mut control, pid, &marker).await?
    {
        return Err(Error::Remote);
    }
    Ok((db, Control { db: control, pid, marker }))
}
