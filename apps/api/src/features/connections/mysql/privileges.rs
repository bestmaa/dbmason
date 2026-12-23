mod account;
mod database;
pub use database::matches;
mod objects;
mod preview;
mod read;
pub mod scoped;
use super::super::{Value, json, model::Mysql};
use super::{Connection, IpAddr, MySqlConnection as Db, Secret, options};
pub use preview::grant_state;
use sqlx::{query_as, query_scalar};
use tokio::time::{Duration, timeout};
pub async fn inspect(ip: IpAddr, secret: &Secret, req: &Mysql) -> Value {
    match timeout(Duration::from_secs(7), read::snapshot(ip, secret, req)).await {
        Ok(Ok(report)) => report,
        _ => json!({"status":"unknown"}),
    }
}
fn decode(text: &str) -> sqlx::Result<Value> {
    serde_json::from_str(text).map_err(|_| sqlx::Error::RowNotFound)
}
