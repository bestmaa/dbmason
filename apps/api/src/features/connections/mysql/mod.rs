pub(super) mod activity;
mod change;
pub(super) mod read;
pub use change::apply;
pub use privileges::grant_state;
pub(super) mod doctor;
mod options;
mod principals;
pub(super) mod privileges;
use super::Secret;
use sqlx::{Connection, MySqlConnection};
use std::net::IpAddr;
pub async fn verify(ip: IpAddr, secret: &Secret, list: bool) -> sqlx::Result<Vec<String>> {
    let options = options::build(ip, secret);
    let mut db = MySqlConnection::connect_with(&options).await?;
    let (user, database): (String, String) =
        sqlx::query_as("SELECT CURRENT_USER(),DATABASE()").fetch_one(&mut db).await?;
    if user.rsplit_once('@').map(|(name, _)| name) != Some(secret.target.username.as_str())
        || database != secret.target.database
    {
        return Err(sqlx::Error::RowNotFound);
    }
    if list {
        return sqlx::query_scalar(principals::STANDARD).fetch_all(&mut db).await;
    }
    Ok(Vec::new())
}
