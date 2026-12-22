mod query;
use crate::shared::Target;
use sqlx::{
    Connection, PgConnection,
    postgres::{PgConnectOptions, PgSslMode},
};
mod rows;
pub use rows::list;
async fn fetch(target: &Target) -> sqlx::Result<Vec<rows::Row>> {
    let options = PgConnectOptions::new_without_pgpass()
        .host("127.0.0.1")
        .port(target.port)
        .database(&target.database)
        .username(&target.user)
        .password(&target.password)
        .ssl_mode(PgSslMode::Disable);
    let mut conn = PgConnection::connect_with(&options).await?;
    let mut tx = conn.begin().await?;
    sqlx::query("SET TRANSACTION READ ONLY").execute(&mut *tx).await?;
    sqlx::query("SET LOCAL statement_timeout = '3s'").execute(&mut *tx).await?;
    let result = sqlx::query_as(query::TABLES).fetch_all(&mut *tx).await?;
    tx.rollback().await?;
    Ok(result)
}
