use super::{Evidence, Operation, Value, json};
pub fn render(identity: Value, op: Operation, items: Vec<Evidence>, manage: bool) -> Value {
    let missing: Vec<_> = items.iter().filter(|c| c.met == Some(false)).map(|c| &c.requirement).collect();
    let status = if items.is_empty() || items.iter().any(|c| c.met.is_none()) {
        "Unknown"
    } else if missing.is_empty() {
        "Allowed"
    } else {
        "Denied"
    };
    let observed = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap_or_default();
    json!({"decision":status,"operation":op,"identity":identity,"evidence":items,
    "missing":missing,"observedAt":observed.as_millis(),
    "application":{"inspect":true,"manage":manage}})
}
