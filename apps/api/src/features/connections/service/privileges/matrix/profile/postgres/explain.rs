use super::{Summary, Value};
pub fn source(row: &Value, name: &str) -> bool {
    row["sources"].as_array().is_some_and(|s| s.iter().any(|v| v == name))
}
pub fn explain(label: &'static str, rows: &[Value]) -> Summary {
    if label == "Custom" {
        let table = rows
            .iter()
            .any(|v| v["scope"] == "relation" && source(v, "Direct") && v["privilege"] != "SELECT");
        if table {
            return (label, "Extra table grants differ from Read and do not form a standard set.");
        }
        return (label, "Direct grants differ from the standard sets for the selected objects.");
    }
    if rows.iter().any(|v| source(v, "Inherited")) {
        return (label, "Role membership adds immediate rights to this direct match.");
    }
    if rows.iter().any(|v| source(v, "SET ROLE only")) {
        return (label, "Direct match. Other privileges require SET ROLE and are unavailable now.");
    }
    (label, "Direct match on the selected objects. Check actions for PUBLIC rights.")
}
