use super::{Connection, IpAddr, PgConnection, Privileges, Secret, Value, options};
use crate::shared::reader::pg_configure;
use sqlx::{query, query_scalar};
const SQL: &str = include_str!("inventory.sql");
pub async fn snapshot(ip: IpAddr, secret: &Secret, req: &Privileges) -> sqlx::Result<Value> {
    let options = options::build(ip, secret).database(&req.database);
    let mut db = PgConnection::connect_with(&options).await?;
    let mut tx = db.begin().await?;
    pg_configure(&mut tx).await?;
    query("SET LOCAL statement_timeout='3s'").execute(&mut *tx).await?;
    let text: String = query_scalar(SQL)
        .bind(&req.role)
        .bind(&req.database)
        .bind(&req.schema)
        .bind(&req.relation)
        .bind(&req.sequence)
        .bind(&secret.target.username)
        .fetch_one(&mut *tx)
        .await?;
    tx.rollback().await?;
    serde_json::from_str(&text).map_err(|_| sqlx::Error::RowNotFound)
}
