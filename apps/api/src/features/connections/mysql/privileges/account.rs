use super::{Db, Mysql, Secret, Value, decode, query_as};
const SQL: &str = include_str!("account.sql");
pub async fn read(db: &mut Db, r: &Mysql, secret: &Secret) -> sqlx::Result<Value> {
    let (actor, database, body): (String, String, String) =
        query_as(SQL).bind(&r.user).bind(&r.host).bind(&r.database).fetch_one(db).await?;
    if actor.rsplit_once('@').map(|x| x.0) != Some(secret.target.username.as_str())
        || database != secret.target.database
    {
        return Err(sqlx::Error::RowNotFound);
    }
    let mut account = decode(&body)?;
    if account["same"] != true {
        account["sessionRoles"] = Value::Null;
    }
    account["inspector"] = Value::String(actor);
    Ok(account)
}
