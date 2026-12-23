use super::super::{Error, Result};
use super::{Connection, IpAddr, PgConnection, Secret, options};
const SNAPSHOT: &str = "SELECT current_user::text,current_database()::text,
 (SELECT count(*) FROM pg_catalog.pg_stat_activity WHERE backend_type='client backend'),
 current_setting('max_connections')::bigint,
 extract(epoch FROM clock_timestamp()-pg_postmaster_start_time())::bigint";
pub async fn read(ip: IpAddr, secret: &Secret) -> Result<(i64, i64, i64)> {
    let mut db = PgConnection::connect_with(&options::build(ip, secret)).await?;
    let (actor, database, used, max, age): (String, String, i64, i64, i64) =
        sqlx::query_as(SNAPSHOT).fetch_one(&mut db).await?;
    if actor != secret.target.username || database != secret.target.database {
        return Err(Error::Forbidden);
    }
    Ok((used, max, age))
}
