mod catalog;
use super::super::doctor::{Report, Request, Status};
use super::{Connection, IpAddr, PgConnection, Secret, options};
use crate::shared::reader::pg_configure;
use sqlx::{ConnectOptions, query_as};
pub async fn check(report: &mut Report, ip: IpAddr, s: &Secret, r: &Request) -> sqlx::Result<()> {
    let options = options::build(ip, s).disable_statement_logging();
    let mut db = PgConnection::connect_with(&options).await?;
    report.connected(s.target.ssl_mode == "verify-full");
    let mut tx = db.begin().await?;
    pg_configure(&mut tx).await?;
    let (user, name): (String, String) =
        query_as("SELECT current_user::text,current_database()::text").fetch_one(&mut *tx).await?;
    if report.matched(user == s.target.username && name == r.database) {
        catalog::read(report, &mut tx, r).await?;
    }
    tx.rollback().await
}
pub fn classify(error: &sqlx::Error) -> &'static str {
    match error.as_database_error().and_then(|e| e.code()).as_deref() {
        Some("28P01" | "28000") => "login",
        Some("3D000") => "missing",
        Some("42501") => "denied",
        _ => "unavailable",
    }
}
