mod view;
use super::{Change, Inventory, Operation, Value, json};
pub use view::render;
pub struct Delta {
    add: Vec<String>,
    remove: Vec<String>,
    preserve: Vec<String>,
}
impl Delta {
    pub fn empty(&self) -> bool {
        self.add.is_empty() && self.remove.is_empty()
    }
}
pub fn delta(c: &Change, state: &Inventory) -> Delta {
    let right = c.right.name();
    let mut plan = Delta { add: Vec::new(), remove: Vec::new(), preserve: state.current.clone() };
    if c.operation == Operation::Grant && !state.current.contains(&right) {
        plan.add.push(right);
    } else if c.operation == Operation::Revoke && state.current.contains(&right) {
        plan.preserve.retain(|p| p != &right);
        plan.remove.push(right);
    }
    plan
}
