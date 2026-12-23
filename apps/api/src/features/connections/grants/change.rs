mod right;
pub use right::Right;
mod validate;
use super::{Error, Result};
use serde::{Deserialize, Serialize};
#[derive(Clone, Copy, Deserialize, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub enum Operation {
    Grant,
    Revoke,
}
#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Change {
    pub user: String,
    pub host: Option<String>,
    pub database: String,
    pub schema: Option<String>,
    pub table: String,
    pub operation: Operation,
    pub right: Right,
}
