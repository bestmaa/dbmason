mod guard;
use super::super::super::{
    Error, Result,
    grants::{Change, Inventory, Request},
};
use super::{Connection, Db, IpAddr, Mysql, Secret, account, database, json, objects, options};
use crate::shared::reader::mysql_configure;
pub async fn grant_state(ip: IpAddr, secret: &Secret, request: &Request) -> Result<Inventory> {
    let c = &request.change;
    let mut db = Db::connect_with(&options::build(ip, secret)).await?;
    mysql_configure(&mut db).await?;
    let mut tx = db.begin().await?;
    let target = guard::target(request);
    let user = account::read(&mut tx, &target, secret).await?;
    let db = database::read(&mut tx, &target).await?;
    let table = objects::read(&mut tx, &target).await?;
    guard::validate(&user, &db, &table)?;
    let stamp = guard::check(&mut tx, c).await?;
    tx.rollback().await?;
    let current = guard::rights(&table["table"])?;
    let broader = guard::rights(&db["privileges"])?;
    let dependencies = guard::dependencies(&user);
    Ok(Inventory { current, broader, dependencies, stamp: json!([user, db, table, stamp]) })
}
