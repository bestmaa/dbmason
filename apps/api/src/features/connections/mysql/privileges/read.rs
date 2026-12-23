use super::{Connection, Db, IpAddr, Mysql, Secret, Value, account, database, json, objects, options};
use crate::shared::reader::mysql_configure;
pub async fn snapshot(ip: IpAddr, secret: &Secret, r: &Mysql) -> sqlx::Result<Value> {
    let mut db = Db::connect_with(&options::build(ip, secret)).await?;
    mysql_configure(&mut db).await?;
    let mut tx = db.begin().await?;
    let context = account::read(&mut tx, r, secret).await?;
    let db_rights = database::read(&mut tx, r).await?;
    let grants = objects::read(&mut tx, r).await?;
    tx.rollback().await?;
    Ok(json!({"status":"observed","account":context,"database":db_rights,"objects":grants}))
}
