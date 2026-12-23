use super::super::Db;
use crate::shared::Target;
use sqlx::{
    Connection,
    postgres::{PgConnectOptions, PgSslMode},
};
pub async fn open() -> sqlx::Result<Db> {
    let t = Target::load("PG")?;
    assert_eq!(t.port, 25450);
    let opts = PgConnectOptions::new_without_pgpass()
        .ssl_mode(PgSslMode::Disable)
        .host("127.0.0.1")
        .port(t.port)
        .username(&t.user)
        .password(&t.password)
        .database(&t.database);
    Db::connect_with(&opts).await
}
