mod bind;
mod check;
use super::{
    Arc, Error, Request, Result, Store, Value, authorize, confirmations, json, network,
    postgresql::change::schema,
};
use crate::features::connections::service;
use tokio::time::{Duration, timeout};
pub struct Context<'a> {
    pub request: &'a Request,
    pub session: authorize::Session,
    pub ip: std::net::IpAddr,
    token: &'a str,
    store: &'a Arc<Store>,
}
pub async fn execute(store: &Arc<Store>, token: &str, r: &Request) -> Result<Value> {
    let pending = r.confirm.as_deref().map(confirmations::take).transpose()?;
    let session = authorize::load(store, token, &r.connection).await?;
    r.validate(&session.engine)?;
    let _permit = service::inspection(false).await?;
    let ip = network::resolve(&session.secret.target.host, session.secret.target.port).await?;
    let ctx = Context { store, token, request: r, session, ip };
    let result =
        timeout(Duration::from_secs(10), schema::run(&ctx, pending)).await.map_err(|_| Error::Timeout)??;
    ctx.check().await?;
    Ok(result)
}
