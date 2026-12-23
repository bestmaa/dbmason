mod read;
mod report;
mod session;
mod state;
mod write;
use super::{
    Connection, Db, Duration, Mysql, Value, account, database, json, objects, options, query_scalar, timeout,
};
use crate::features::connections::{
    Error, Result,
    grants::mysql_batch::{Context, Request, Scope, Step},
};
pub use session::prepare;
use std::collections::{BTreeMap, BTreeSet};
pub use write::apply;
#[derive(serde::Serialize, Clone, PartialEq)]
pub struct Inventory {
    identity: Value,
    stamps: Vec<String>,
    rights: BTreeMap<String, BTreeSet<String>>,
}
