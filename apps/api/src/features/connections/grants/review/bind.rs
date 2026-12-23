use super::super::Error;
use super::{Arc, Request, Result, Store, Value, authorize, inspect, json, lifecycle, network, response};
use lifecycle::plan::confirmations;
mod revision;
pub async fn verify(store: &Arc<Store>, token: &str, r: &Request) -> Result<Value> {
    let pending = r.confirm.as_deref().map(confirmations::take).transpose()?;
    let session = authorize::load(store, token, &r.connection).await?;
    r.change.validate(&session.engine)?;
    let ip = network::resolve(&session.secret.target.host, session.secret.target.port).await?;
    let state = inspect::read(&session, ip, r).await?;
    let current = authorize::load(store, token, &r.connection).await?;
    if current.actor != session.actor {
        return Err(Error::Conflict);
    }
    let digest = revision::digest(token, &session, ip, r, &state);
    let plan = response::delta(&r.change, &state);
    let proof = if let Some(expected) = pending {
        confirmations::verify(expected, digest)?;
        None
    } else if plan.empty() {
        None
    } else {
        confirmations::review(digest, None)?
    };
    Ok(response::render(&r.change, state, plan, proof))
}
