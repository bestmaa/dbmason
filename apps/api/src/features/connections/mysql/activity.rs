use super::super::{Error, Result};
use super::{Connection, IpAddr, MySqlConnection, Secret, options};
const SNAPSHOT:&str="SELECT CURRENT_USER(),DATABASE(),
 CAST((SELECT VARIABLE_VALUE FROM performance_schema.global_status WHERE VARIABLE_NAME='Threads_connected') AS SIGNED),
 CAST(@@GLOBAL.max_connections AS SIGNED),
 CAST((SELECT VARIABLE_VALUE FROM performance_schema.global_status WHERE VARIABLE_NAME='Uptime') AS SIGNED)";
pub async fn read(ip: IpAddr, secret: &Secret) -> Result<(i64, i64, i64)> {
    let mut db = MySqlConnection::connect_with(&options::build(ip, secret)).await?;
    let (actor, database, used, max, age): (String, String, i64, i64, i64) =
        sqlx::query_as(SNAPSHOT).fetch_one(&mut db).await?;
    if actor.rsplit_once('@').map(|(name, _)| name) != Some(secret.target.username.as_str())
        || database != secret.target.database
    {
        return Err(Error::Forbidden);
    }
    Ok((used, max, age))
}
