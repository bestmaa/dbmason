mod read;
use super::super::{Value, json, model::Postgres as Privileges};
use super::{Connection, IpAddr, PgConnection, Secret, options};
use tokio::time::{Duration, timeout};
pub async fn inspect(ip: IpAddr, secret: &Secret, req: &Privileges) -> Value {
    match timeout(Duration::from_secs(7), read::snapshot(ip, secret, req)).await {
        Ok(Ok(report)) => report,
        Ok(Err(sqlx::Error::Database(error))) if error.code().as_deref() == Some("57014") => limit(),
        Err(_) => limit(),
        _ => json!({"status":"unavailable","rights":[]}),
    }
}
fn limit() -> Value {
    json!({"status":"limit","rights":[]})
}
