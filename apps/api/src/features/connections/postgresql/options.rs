use super::{IpAddr, Secret};
use sqlx::postgres::{PgConnectOptions, PgSslMode};
pub fn build(ip: IpAddr, secret: &Secret) -> PgConnectOptions {
    let t = &secret.target;
    let mode = match t.ssl_mode.as_str() {
        "disable" => PgSslMode::Disable,
        "prefer" => PgSslMode::Prefer,
        "require" => PgSslMode::Require,
        _ => PgSslMode::VerifyFull,
    };
    let options = PgConnectOptions::new_without_pgpass()
        .host(&t.host)
        .hostaddr(ip)
        .port(t.port)
        .database(&t.database)
        .username(&t.username)
        .password(&secret.password)
        .ssl_mode(mode);
    if let Some(ca) = std::env::var_os("DBMASON_DATABASE_CA") { options.ssl_root_cert(ca) } else { options }
}
