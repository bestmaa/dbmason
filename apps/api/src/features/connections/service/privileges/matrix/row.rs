mod actions;
use super::{Operation, Privileges, Value, decision, json, profile};
pub fn render(target: &Privileges, report: &Value) -> Value {
    let cells: Vec<_> = actions::ALL
        .into_iter()
        .filter(|op| op.supports(target))
        .map(|op| decision::cell(target, op, report))
        .collect();
    let (label, reason) = profile::describe(target, report);
    json!({"identity":decision::identity(target),"observedAt":decision::observed(),
      "profile":label,"reason":reason,"cells":cells})
}
