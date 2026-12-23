use super::{Privileges, Secret, Value, mysql, postgresql, row};
use std::net::IpAddr;
use tokio::time::{Duration, Instant, timeout_at};
pub async fn one(ip: IpAddr, secret: &Secret, req: &Privileges) -> Value {
    match req {
        Privileges::Postgres(r) => postgresql::privileges::inspect(ip, secret, r).await,
        Privileges::Mysql(r) => mysql::privileges::inspect(ip, secret, r).await,
    }
}
pub async fn all(ip: IpAddr, secret: &Secret, targets: &[Privileges]) -> Vec<Value> {
    let end = Instant::now() + Duration::from_secs(10);
    let mut rows = Vec::new();
    for target in targets {
        let report = if Instant::now() >= end {
            Value::Null
        } else {
            timeout_at(end, one(ip, secret, target)).await.unwrap_or(Value::Null)
        };
        rows.push(row::render(target, &report));
    }
    rows
}
