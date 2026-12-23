use super::{Error, Inventory, Request, Result, authorize::Session, mysql, postgresql};
use std::net::IpAddr;
use tokio::time::{Duration, timeout};
pub async fn read(session: &Session, ip: IpAddr, request: &Request) -> Result<Inventory> {
    let _permit = super::super::service::inspection(session.engine == "mysql").await?;
    timeout(Duration::from_secs(10), async {
        let change = &request.change;
        match session.engine.as_str() {
            "postgresql" => postgresql::grant_state(ip, &session.secret, change).await,
            "mysql" => mysql::grant_state(ip, &session.secret, request).await,
            _ => Err(Error::Invalid),
        }
    })
    .await
    .map_err(|_| Error::Timeout)?
}
