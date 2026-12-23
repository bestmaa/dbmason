mod read;
mod report;
mod write;
use super::{AssertSqlSafe, Connection, Db, Error, Result, Value, check, ident, json, query, query_as};
use crate::features::connections::grants::batch::{Context, Request, Scope, Step};
mod session;
use serde::Serialize;
pub use session::{begin, bounded, open};
use sqlx::{Postgres, Transaction};
use tokio::time::{Duration, timeout};
pub use write::apply;
#[derive(Serialize)]
pub struct Inventory {
    role: check::State,
    rows: Vec<Row>,
}
#[derive(Serialize)]
struct Row {
    identity: String,
    revision: String,
    direct: bool,
    broader: bool,
}
type Tx<'a> = Transaction<'a, Postgres>;
