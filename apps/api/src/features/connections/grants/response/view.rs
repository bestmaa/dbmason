mod notices;
use super::{Change, Delta, Inventory, Value, json};
pub fn render(c: &Change, s: Inventory, d: Delta, proof: Option<String>) -> Value {
    let status = if d.empty() {
        "noop"
    } else if proof.is_some() {
        "preview"
    } else {
        "validated"
    };
    let reason = if d.empty() {
        "Direct privileges already match the request."
    } else if d.add.is_empty() {
        "Remove only the selected direct table grant."
    } else {
        "Add only the missing direct table grant."
    };
    let warnings = notices::list(c, &s);
    json!({"status":status,"change":c,"current":s.current,"added":d.add,"removed":d.remove,
 "preserved":d.preserve,"broader":s.broader,"dependencies":s.dependencies,
 "warnings":warnings,"reason":reason,"proof":proof})
}
