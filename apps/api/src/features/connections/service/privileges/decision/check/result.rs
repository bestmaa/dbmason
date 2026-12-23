use super::{Evidence, Operation, Value, json};
pub fn render(op: Operation, items: Vec<Evidence>) -> Value {
    let missing: Vec<_> = items.iter().filter(|c| c.met == Some(false)).map(|c| &c.requirement).collect();
    let status = if items.is_empty() || items.iter().any(|c| c.met.is_none()) {
        "Unknown"
    } else if missing.is_empty() {
        "Allowed"
    } else {
        "Denied"
    };
    json!({"decision":status,"operation":op,"evidence":items,"missing":missing})
}
pub fn observed() -> Value {
    let time = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap_or_default();
    Value::from(time.as_millis() as u64)
}
pub fn single(mut cell: Value, identity: Value, manage: bool) -> Value {
    cell["identity"] = identity;
    cell["observedAt"] = observed();
    cell["application"] = json!({"inspect":true,"manage":manage});
    cell
}
