mod step;
use super::Operation;
use serde::{Deserialize, Serialize};
pub use step::Step;
#[derive(Serialize, Deserialize, PartialEq, Eq, Clone, Copy, Debug)]
#[serde(rename_all = "camelCase")]
pub enum Scope {
    Database,
    Table,
    Column,
    Procedure,
    Function,
}
mod right;
pub use right::Right;
