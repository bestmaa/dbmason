mod classify;
mod input;
mod report;
mod run;
use super::{
    Arc, Error, Reference, Result, Secret, Store, Value, grants::authorize, json, mysql, network, postgresql,
};
pub use input::Request;
pub use report::{Report, Status};
use std::net::IpAddr;
use tokio::time::{Duration, timeout};
pub async fn diagnose(store: &Arc<Store>, token: &str, r: Request) -> Result<Value> {
    let session = authorize::load(store, token, &r.connection).await?;
    let mysql = session.engine == "mysql";
    r.validate(mysql)?;
    let _permit = super::service::inspection(mysql).await?;
    let secret = r.select(session.secret);
    let mut checks = Report::default();
    let work = run::inspect(&mut checks, &secret, &r, mysql);
    if timeout(Duration::from_secs(10), work).await.is_err() {
        checks.issue = "timeout";
    }
    let now = authorize::load(store, token, &r.connection).await?;
    if now.actor != session.actor || now.engine != session.engine {
        return Err(Error::Conflict);
    }
    Ok(json!({"engine":session.engine,"checks":checks}))
}
