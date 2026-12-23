use super::super::{Arc, Error, Reference, Result, Store, Value, json, mysql, network, postgresql, storage};
use tokio::time::{Duration, timeout};
pub async fn run(store: &Arc<Store>, token: &str, reference: Reference) -> Result<Value> {
    let snapshot = reference.clone();
    let (engine, secret) = store
        .authorized(token, move |db, _| {
            let row = storage::load(db, &snapshot)?;
            Ok((row.profile.engine.clone(), row.open()?))
        })
        .await?;
    let ip = network::resolve(&secret.target.host, secret.target.port).await?;
    let metrics = async {
        match engine.as_str() {
            "postgresql" => postgresql::activity::read(ip, &secret).await,
            "mysql" => mysql::activity::read(ip, &secret).await,
            _ => Err(Error::Invalid),
        }
    };
    let (sessions, capacity, uptime) =
        timeout(Duration::from_secs(5), metrics).await.map_err(|_| Error::Timeout)??;
    store
        .authorized(token, move |db, _| {
            storage::load(db, &reference)?;
            Ok(json!({"sessions":sessions,"capacity":capacity,"uptime":uptime}))
        })
        .await
}
