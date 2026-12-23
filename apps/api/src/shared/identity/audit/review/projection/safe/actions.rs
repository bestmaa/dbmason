pub fn action(s: &str) -> &str {
    let Some((area, op)) = s.split_once('.') else { return "historical" };
    let allowed = match area {
        "identity" => matches!(
            op,
            "login" | "setup" | "logout" | "members" | "create" | "access" | "prepare" | "enable" | "disable"
        ),
        "connections" => matches!(op, "activity" | "list" | "save" | "remove" | "principals" | "check"),
        "lifecycle" => {
            matches!(op, "CreateDatabase" | "CreateLogin" | "DropLogin" | "Rotate" | "Enable" | "Disable")
        }
        "workspace" => {
            matches!(op, "explore" | "query" | "catalog" | "rows" | "structure" | "relationships")
                || matches!(op, "catalog.read" | "data.read" | "query.read")
        }
        "permissions" => matches!(op, "postgres" | "mysql" | "mysqlStep" | "profiles"),
        "account" => matches!(op, "two-factor.enable" | "two-factor.disable"),
        "connection" => matches!(op, "create" | "delete.saved" | "endpoint.update"),
        "database" => matches!(op, "create" | "schemas" | "createSchema"),
        "principal" => {
            matches!(op, "create" | "drop" | "access.set" | "access.revoke")
                || matches!(op, "login.enable" | "login.disable" | "password.rotate")
        }
        "inventory" => matches!(op, "catalog" | "privileges" | "checkAction" | "matrix" | "grantPlan"),
        _ => false,
    };
    if allowed { s } else { "historical" }
}
