pub(super) mod activity;
pub(super) mod change;
pub(super) mod read;
pub use change::{apply, grant_state};
pub(super) mod doctor;
mod options;
mod principals;
pub(super) mod privileges;
pub(super) mod records;
use super::Secret;
use sqlx::{Connection, PgConnection};
use std::net::IpAddr;
pub async fn verify(ip: IpAddr, secret: &Secret, list: bool) -> sqlx::Result<Vec<String>> {
    let options = options::build(ip, secret);
    let mut db = PgConnection::connect_with(&options).await?;
    let (user, database): (String, String) =
        sqlx::query_as("SELECT current_user::text,current_database()::text").fetch_one(&mut db).await?;
    if user != secret.target.username || database != secret.target.database {
        return Err(sqlx::Error::RowNotFound);
    }
    if list {
        return sqlx::query_scalar(principals::STANDARD).fetch_all(&mut db).await;
    }
    Ok(Vec::new())
}
