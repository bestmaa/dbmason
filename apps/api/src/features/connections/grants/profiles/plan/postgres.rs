use super::Rights;
pub fn rights(kind: &str) -> Rights {
    let mut steps = vec![("database", "CONNECT")];
    if kind == "connect" {
        return steps;
    }
    if kind == "maintainer" {
        steps.clear();
    }
    steps.push(("schema", "USAGE"));
    match kind {
        "migration" | "maintainer" => steps.push(("schema", "CREATE")),
        "read" => steps.extend([("table", "SELECT"), ("sequence", "SELECT")]),
        "runtime" | "write" => {
            for scope in ["table", "futureTables"] {
                if scope == "futureTables" && kind == "write" {
                    break;
                }
                for right in ["SELECT", "INSERT", "UPDATE", "DELETE"] {
                    steps.push((scope, right));
                }
                steps.push((if scope == "table" { "sequence" } else { "futureSequences" }, "USAGE"));
            }
        }
        _ => return vec![],
    }
    steps
}
