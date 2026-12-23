use super::super::Db;
use crate::shared::Target;
use sqlx::{
    Connection,
    mysql::{MySqlConnectOptions, MySqlSslMode},
};
pub async fn open() -> sqlx::Result<Db> {
    let t = Target::load("MYSQL")?;
    assert_eq!(t.port, 23350);
    let opts = MySqlConnectOptions::new()
        .ssl_mode(MySqlSslMode::Required)
        .host("127.0.0.1")
        .port(t.port)
        .username(&t.user)
        .password(&t.password)
        .database(&t.database);
    Db::connect_with(&opts).await
}
