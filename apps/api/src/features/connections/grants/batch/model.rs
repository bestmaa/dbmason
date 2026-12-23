use super::Operation;
use serde::{Deserialize, Serialize};
#[derive(Serialize, Deserialize, Clone, Copy, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum Scope {
    Database,
    Schema,
    Table,
    Sequence,
    FutureTables,
    FutureSequences,
}
#[derive(Serialize, Deserialize, Clone, Copy, PartialEq, Eq, Debug)]
#[serde(rename_all = "UPPERCASE")]
pub enum Right {
    Connect,
    Create,
    Usage,
    Select,
    Insert,
    Update,
    Delete,
}
mod step;
pub use step::Step;
