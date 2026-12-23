use super::super::{
    super::lifecycle::{Change, Kind},
    change::check,
};
use super::{Connection, Db, Error, Result, Session, mysql_grants, options, query_scalar};
pub async fn run(ctx: &Session<'_>) -> Result<()> {
    let mut db = Db::connect_with(&options::build(ctx.ip, ctx.admin)).await?;
    let r = ctx.request;
    let identity: String = query_scalar("SELECT CURRENT_USER()").fetch_one(&mut db).await?;
    let host = r.host.as_deref().ok_or(Error::Invalid)?;
    if identity.rsplit_once('@').map(|a| a.0) != Some(ctx.admin.target.username.as_str()) {
        return Err(Error::Forbidden);
    }
    let change = Change {
        kind: Kind::Enable,
        name: r.user.clone(),
        host: r.host.clone(),
        owner: None,
        connect: vec![],
    };
    let state = check::account(&mut db, &change).await?.ok_or(Error::Forbidden)?;
    if state.0 != "N" || state.2 != 0 {
        return Err(Error::Forbidden);
    }
    mysql_grants(&mut db, &r.user, host, true).await.map_err(|_| Error::Forbidden)
}
