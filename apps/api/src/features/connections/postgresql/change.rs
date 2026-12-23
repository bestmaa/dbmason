mod check;
mod preview;
pub mod schema;
pub mod scoped;
pub use preview::grant_state;
mod database;
mod identifier;
mod mutate;
mod roles;
mod scram;
mod session;
use super::super::lifecycle::{Change, Context, Kind, plan};
use super::super::{Error, Result, Value, json};
use super::options;
use identifier::ident;
use sqlx::{AssertSqlSafe, Connection, PgConnection as Db, query, query_as, query_scalar};
pub async fn apply(ctx: &Context<'_>) -> Result<Value> {
    let mut db = session::open(ctx, &ctx.secret.target.database).await?;
    let change = &ctx.request.change;
    query("SELECT pg_advisory_lock(hashtext($1))").bind(&change.name).execute(&mut db).await?;
    if change.kind == Kind::CreateDatabase {
        return database::create(&mut db, ctx, change).await;
    }
    let mut tx = db.begin().await?;
    let result = roles::apply(&mut tx, ctx, change).await?;
    tx.commit().await?;
    Ok(result)
}
