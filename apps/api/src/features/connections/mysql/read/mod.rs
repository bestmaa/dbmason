mod access;
mod columns;
mod explore;
mod failure;
mod fetch;
mod key;
mod metadata;

mod preflight;
mod query;
use super::{
    super::{
        Error, Result, Value,
        read::{Explore, Level, Operation, Output, Plan, Record, Session, browse, inspection},
    },
    options,
};
use crate::shared::reader::{mysql_check as check, mysql_configure as configure, mysql_grants};
use sqlx::{AssertSqlSafe, Connection, MySqlConnection as Db, Row, query_as, query_scalar};
pub async fn run(ctx: &Session<'_>) -> Result<Value> {
    preflight::run(ctx).await?;
    let mut db = Db::connect_with(&options::build(ctx.ip, &ctx.reader)).await?;
    configure(&mut db).await?;
    let mut tx = db.begin().await?;
    let result = access::read(&mut tx, ctx).await;
    tx.rollback().await?;
    result
}
