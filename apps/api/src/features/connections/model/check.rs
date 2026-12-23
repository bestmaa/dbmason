mod right;
mod validate;
use super::Privileges;
#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Check {
    pub operation: Operation,
    pub target: Privileges,
}
#[derive(serde::Deserialize, serde::Serialize, Clone, Copy)]
#[serde(rename_all = "camelCase")]
pub enum Operation {
    Login,
    Connect,
    CreateSchema,
    CreateTable,
    UseSchema,
    Select,
    Insert,
    Update,
    Delete,
    NextValue,
    InsertWithSequence,
}
