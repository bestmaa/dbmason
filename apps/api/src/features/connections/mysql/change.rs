mod accounts;
pub(super) mod check;
mod database;
mod dependencies;
mod mutate;
use super::super::lifecycle::{Change, Context, Kind, plan};
use super::super::{Error, Result, Value, json};
use super::options;
use sqlx::{AssertSqlSafe, Connection, Executor, MySqlConnection as Db, Row, query_as, query_scalar};
pub async fn apply(ctx: &Context<'_>) -> Result<Value> {
    let mut db = Db::connect_with(&options::build(ctx.ip, ctx.secret)).await?;
    let (account, schema): (String, String) =
        query_as("SELECT CURRENT_USER(),DATABASE()").fetch_one(&mut db).await?;
    if account.rsplit_once('@').map(|(user, _)| user) != Some(ctx.secret.target.username.as_str())
        || schema != ctx.secret.target.database
    {
        return Err(Error::Forbidden);
    }
    let c = &ctx.request.change;
    let locked: i64 = query_scalar("SELECT GET_LOCK(SHA2(?,256),1)").bind(&c.name).fetch_one(&mut db).await?;
    if locked != 1 {
        return Err(Error::Busy);
    }
    if c.kind == Kind::CreateDatabase {
        return database::create(&mut db, ctx, c).await;
    }
    accounts::apply(&mut db, ctx, c).await
}
