mod postgres;
use super::Rights;
pub fn rights(engine: &str, kind: &str) -> Rights {
    if engine == "postgresql" {
        return postgres::rights(kind);
    }
    let (scope, items): (&str, &[&str]) = match kind {
        "migration" => ("database", &["CREATE", "INSERT", "ALTER", "INDEX"]),
        "maintainer" => ("database", &["CREATE", "INDEX"]),
        "runtime" | "write" => ("table", &["SELECT", "INSERT", "UPDATE", "DELETE"]),
        "read" => ("table", &["SELECT"]),
        _ => return vec![],
    };
    items.iter().map(|r| (scope, *r)).collect()
}
