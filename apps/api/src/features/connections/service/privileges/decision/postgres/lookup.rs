use super::{Evidence, Value};
pub fn check(rows: &[Value], scope: &str, privilege: &str) -> Evidence {
    let label = format!("{scope} {privilege}");
    let Some(row) = rows.iter().find(|r| r["scope"] == scope && r["privilege"] == privilege) else {
        return Evidence::new(label, None, "Object not visible or unsupported");
    };
    let source = row["sources"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(Value::as_str)
        .collect::<Vec<_>>()
        .join(", ");
    let source = if source.is_empty() { "Engine privilege check" } else { &source };
    Evidence::new(label, row["effective"].as_bool(), source)
}
pub fn rows(report: &Value) -> Result<&[Value], Evidence> {
    let reason = if report["status"] == "limit" {
        "Inspection budget exceeded"
    } else {
        "Role or database unavailable"
    };
    report["rights"]
        .as_array()
        .filter(|v| !v.is_empty())
        .map(Vec::as_slice)
        .ok_or_else(|| Evidence::unknown(reason))
}
