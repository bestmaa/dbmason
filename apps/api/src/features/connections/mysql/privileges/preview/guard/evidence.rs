use super::{Error, Result, Value};
pub fn rights(value: &Value) -> Result<Vec<String>> {
    let list = value.as_str().ok_or(Error::Forbidden)?;
    Ok(list.split(',').filter(|p| !p.is_empty()).map(str::to_string).collect())
}
pub fn dependencies(user: &Value) -> Vec<String> {
    let mut items = Vec::new();
    if user["locked"] == true {
        items.push("Account is locked".into());
    }
    if user["expired"] == true {
        items.push("Account password has expired".into());
    }
    items
}
