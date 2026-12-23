use super::{mysql, postgresql};
pub fn issue(error: &sqlx::Error, mysql: bool) -> &'static str {
    if matches!(error, sqlx::Error::Tls(_)) {
        "tls"
    } else if mysql {
        mysql::doctor::classify(error)
    } else {
        postgresql::doctor::classify(error)
    }
}
