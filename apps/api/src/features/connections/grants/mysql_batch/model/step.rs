use super::{Deserialize, Operation, Right, Scope, Serialize};
#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Step {
    pub scope: Scope,
    pub object: String,
    pub column: String,
    pub operation: Operation,
    pub right: Right,
}
impl Step {
    pub fn key(&self) -> String {
        format!("{:?}.{}.{}", self.scope, self.object, self.column)
    }
    pub fn wanted(&self) -> bool {
        self.operation == Operation::Grant
    }
}
