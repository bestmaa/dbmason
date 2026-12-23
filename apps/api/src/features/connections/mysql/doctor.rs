mod catalog;
mod failure;
use super::super::doctor::{Report, Request, Status};
use super::{Connection, IpAddr, MySqlConnection, Secret, options, privileges};
use crate::shared::reader::mysql_configure;
pub use failure::classify;
use sqlx::{ConnectOptions, query_as};
pub async fn check(out: &mut Report, ip: IpAddr, s: &Secret, r: &Request) -> sqlx::Result<()> {
    let options = options::build(ip, s).disable_statement_logging();
    let mut db = MySqlConnection::connect_with(&options).await?;
    out.connected(s.target.ssl_mode == "verify-full");
    mysql_configure(&mut db).await?;
    let mut tx = db.begin().await?;
    let (who, name): (String, String) =
        query_as("SELECT CURRENT_USER(),DATABASE()").fetch_one(&mut *tx).await?;
    let user = &s.target.username;
    let host = r.host.as_deref().unwrap_or_default();
    if out.matched(who.rsplit_once('@') == Some((user.as_str(), host)) && name == r.database) {
        catalog::read(out, &mut tx, user, host, &name).await?;
    }
    tx.rollback().await
}
