mod access;
mod columns;
mod explore;
mod failure;
mod fetch;
mod key;
mod metadata;
mod query;
mod session;

use super::{
    super::{
        Error, Result, Value,
        read::{Explore, Level, Operation, Output, Plan, Record, Session, browse, inspection},
    },
    options,
};
use crate::shared::reader::{pg_check as check, pg_configure as configure};
use sqlx::{AssertSqlSafe, Connection, PgConnection as Db, Row, query_as, query_scalar};

pub async fn run(ctx: &Session<'_>) -> Result<Value> {
    session::preflight(ctx).await?;
    let mut db = Db::connect_with(&options::build(ctx.ip, &ctx.reader)).await?;
    let mut tx = db.begin().await?;
    configure(&mut tx).await?;
    let result = access::read(&mut tx, ctx).await;
    tx.rollback().await?;
    result
}
