use crate::shared::reader::{pg_check as check, pg_configure as configure};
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
    configure(&mut tx).await?;
    check(&mut tx, &target.user, &target.database, true).await?;
    let result = sqlx::query_as(query::TABLES).fetch_all(&mut *tx).await?;
    tx.rollback().await?;
    Ok(result)
}
