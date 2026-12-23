use super::Value;
pub fn list(scopes: Vec<(&str, &Value)>, right: &str) -> Option<String> {
    let mut found = Vec::new();
    for (scope, values) in scopes {
        if values.as_str()?.split(',').any(|p| p == right) {
            found.push(scope);
        }
    }
    Some(found.join(", "))
}
