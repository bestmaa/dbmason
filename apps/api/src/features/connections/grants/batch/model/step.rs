use super::{Deserialize, Operation, Right, Scope, Serialize};
#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Step {
    pub scope: Scope,
    pub schema: String,
    pub object: String,
    pub creator: String,
    pub operation: Operation,
    pub right: Right,
}
impl Step {
    pub fn wanted(&self) -> bool {
        self.operation == Operation::Grant
    }
    pub fn key(&self) -> (Scope, &str, &str, &str, Right) {
        (self.scope, &self.schema, &self.object, &self.creator, self.right)
    }
}
