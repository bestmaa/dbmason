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
#[derive(Serialize, Deserialize, PartialEq, Eq, Clone, Copy, Debug)]
#[serde(rename_all = "UPPERCASE")]
pub enum Right {
    Select,
    Insert,
    Update,
    Delete,
    Execute,
}
impl Right {
    pub fn name(self) -> String {
        format!("{self:?}").to_ascii_uppercase()
    }
}
