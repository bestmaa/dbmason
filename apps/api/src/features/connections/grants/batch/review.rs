mod context;
use super::{
    Arc, Context, Error, Request, Result, Store, Value, authorize, confirmations, json, network,
    postgresql::change::scoped,
};
use tokio::time::{Duration, timeout};
pub async fn execute(store: &Arc<Store>, token: &str, r: &Request) -> Result<Value> {
    let pending = r.confirm.as_deref().map(confirmations::take).transpose()?;
    let session = authorize::load(store, token, &r.connection).await?;
    r.validate(&session.engine)?;
    let _permit = crate::features::connections::service::inspection(false).await?;
    let ip = network::resolve(&session.secret.target.host, session.secret.target.port).await?;
    let ctx = Context { store, token, ip, session, request: r };
    ctx.check().await?;
    let mut db = timeout(Duration::from_secs(5), scoped::open(&ctx)).await.map_err(|_| Error::Timeout)??;
    let mut tx = scoped::begin(&mut db).await?;
    let state = scoped::bounded(&mut tx, &ctx).await?;
    ctx.check().await?;
    let digest = ctx.digest(&state);
    let Some(ticket) = pending else {
        let proof = if state.changed(r) { confirmations::review(digest, None)? } else { None };
        return Ok(state.preview(r, proof));
    };
    confirmations::verify(ticket, digest)?;
    let report = scoped::apply(tx, &ctx, state).await;
    ctx.check().await?;
    Ok(report)
}
