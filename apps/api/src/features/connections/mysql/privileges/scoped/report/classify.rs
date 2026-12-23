use super::Value;
pub fn step(before: bool, want: bool, now: Option<bool>, confirmed: bool) -> &'static str {
    match now {
        None => "unknown",
        Some(current) if current != want => "remaining",
        Some(_) if before == want => "unchanged",
        Some(_) if confirmed => "applied",
        _ => "unknown",
    }
}
pub fn overall(rows: &[Value]) -> &'static str {
    if rows.iter().any(|r| r["outcome"] == "unknown") {
        "uncertain"
    } else if rows.iter().any(|r| r["outcome"] == "remaining") {
        "partial"
    } else {
        "verified"
    }
}
#[cfg(test)]
mod tests;
