use crate::shared::reader::{mysql_check as check, mysql_configure as configure};
mod query;
use crate::shared::Target;
use sqlx::{
    Connection, MySqlConnection,
    mysql::{MySqlConnectOptions, MySqlSslMode},
};
mod rows;
pub use rows::list;
async fn fetch(target: &Target) -> sqlx::Result<Vec<rows::Row>> {
    let options = MySqlConnectOptions::new()
        .host("127.0.0.1")
        .port(target.port)
        .database(&target.database)
        .username(&target.user)
        .password(&target.password)
        .ssl_mode(MySqlSslMode::Required);
    let mut conn = MySqlConnection::connect_with(&options).await?;
    configure(&mut conn).await?;
    let mut tx = conn.begin().await?;
    check(&mut tx, &target.user, "%", &target.database).await?;
    let result = sqlx::query_as(query::TABLES).fetch_all(&mut *tx).await?;
    tx.rollback().await?;
    Ok(result)
}
