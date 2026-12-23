use super::super::super::{
    Secret,
    grants::{Change, Inventory},
};
use super::{Connection, Error, Result, check, json, query_as, session};
use crate::shared::reader::pg_configure;
use std::net::IpAddr;
const SQL: &str = include_str!("preview.sql");
type Snapshot = (Vec<String>, Vec<String>, Vec<String>, String);
pub async fn grant_state(ip: IpAddr, secret: &Secret, c: &Change) -> Result<Inventory> {
    let mut db = session::connect(ip, secret, &c.database).await?;
    let mut tx = db.begin().await?;
    pg_configure(&mut tx).await?;
    sqlx::query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ").execute(&mut *tx).await?;
    let role = check::role(&mut tx, &c.user).await?.ok_or(Error::Forbidden)?;
    (!role.2).then_some(()).ok_or(Error::Forbidden)?;
    check::inspect(&mut tx, ip, secret, &c.database, &role.0).await?;
    let (current, broader, dependencies, object): Snapshot = query_as(SQL)
        .bind(&role.0)
        .bind(&c.schema)
        .bind(&c.table)
        .bind(c.right.name())
        .fetch_optional(&mut *tx)
        .await?
        .ok_or(Error::Forbidden)?;
    tx.rollback().await?;
    Ok(Inventory { current, broader, dependencies, stamp: json!([role, object]) })
}
