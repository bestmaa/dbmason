use super::{Evidence, Value};
pub fn check(report: &Value, right: &str, create: bool) -> Evidence {
    let account = &report["account"];
    let db = &report["database"];
    let mut scopes = vec![("Global", &account["global"]), ("Database", &db["privileges"])];
    if !create {
        scopes.push(("Table", &report["objects"]["table"]));
    }
    let label = format!("{} {right}", if create { "Database" } else { "Table" });
    if db["wildcard"] != false || account["restricted"] != false {
        return Evidence::new(label, None, "Pattern or partial revoke needs review");
    }
    for (scope, grants) in scopes {
        let Some(list) = grants.as_str() else {
            return Evidence::unknown("Incomplete grants");
        };
        if list.split(',').any(|p| p == right) {
            return Evidence::new(label, Some(true), scope);
        }
    }
    if ["roles", "defaultRole", "mandatory", "proxy", "dynamic"].iter().any(|k| account[*k] != false) {
        return Evidence::new(label, None, "Role, proxy or dynamic grants need review");
    }
    Evidence::new(label, Some(false), "No matching scope grant")
}
