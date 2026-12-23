mod identifier;
use identifier::quoted;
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
    let privs = if let Some(rest) = privs.strip_prefix("SELECT (") {
        let Some((names, tail)) = rest.split_once(')') else { return false };
        if table == "*" || !names.split(", ").all(quoted) {
            return false;
        }
        if tail.is_empty() {
            return quoted(database) && quoted(table);
        }
        let Some(extra) = tail.strip_prefix(", ") else { return false };
        extra
    } else {
        privs
    };
    quoted(database)
        && (table == "*" || quoted(table))
        && privs.split(", ").all(|p| matches!(p, "SELECT" | "INSERT" | "UPDATE" | "DELETE" | "SHOW VIEW"))
}
