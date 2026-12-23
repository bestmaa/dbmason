mod explain;
use explain::source;
mod pattern;
use super::{Summary, Value};
pub fn describe(r: &Value) -> Summary {
    let Some(rows) = r["rights"].as_array().filter(|_| r["status"] == "complete") else {
        return ("Unknown", "One or more named objects or the login could not be inspected.");
    };
    if rows.iter().any(|v| source(v, "Owner ACL") || source(v, "Superuser") || v["ownership"] == "owner") {
        return ("Custom", "Ownership or superuser access is outside a direct grant preset.");
    }
    if rows.iter().any(|v| source(v, "Direct grant option")) {
        return ("Custom", "A direct grant allows delegation.");
    }
    let mut direct = Vec::new();
    for row in rows.iter().filter(|v| source(v, "Direct")) {
        direct
            .push((row["scope"].as_str().unwrap_or_default(), row["privilege"].as_str().unwrap_or_default()));
    }
    let label = pattern::classify(&direct, rows.iter().any(|v| v["scope"] == "sequence"));
    explain::explain(label, rows)
}
