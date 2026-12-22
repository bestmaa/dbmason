use super::{IpAddr, Secret};
use sqlx::mysql::{MySqlConnectOptions, MySqlSslMode};
pub fn build(ip: IpAddr, secret: &Secret) -> MySqlConnectOptions {
    let t = &secret.target;
    let mode = match t.ssl_mode.as_str() {
        "disable" => MySqlSslMode::Disabled,
        "prefer" => MySqlSslMode::Preferred,
        "require" => MySqlSslMode::Required,
        _ => MySqlSslMode::VerifyIdentity,
    };
    let options = MySqlConnectOptions::new()
        .host(&ip.to_string())
        .tls_sni_servername(&t.host)
        .port(t.port)
        .database(&t.database)
        .username(&t.username)
        .password(&secret.password)
        .ssl_mode(mode);
    if let Some(ca) = std::env::var_os("DBMASON_DATABASE_CA") { options.ssl_ca(ca) } else { options }
}
