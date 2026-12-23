#[cfg(test)]
mod tests;
pub fn direct(text: &str, user: &str, host: &str) -> bool {
    let suffix = format!(" TO `{user}`@`{host}`");
    let Some(body) = text.strip_prefix("GRANT ").and_then(|s| s.strip_suffix(&suffix)) else { return false };
    if body == "USAGE ON *.*" {
        return true;
    }
    let Some((privs, on)) = body.split_once(" ON ") else { return false };
    let Some((database, table)) = on.split_once('.') else { return false };
    fn quoted(s: &str) -> bool {
        s.len() > 2 && s.starts_with('`') && s.ends_with('`') && !s[1..s.len() - 1].contains('`')
    }
    quoted(database)
        && (table == "*" || quoted(table))
        && privs.split(", ").all(|p| matches!(p, "SELECT" | "INSERT" | "UPDATE" | "DELETE" | "SHOW VIEW"))
}
