use super::{Row, Value};
impl Row {
    pub fn status(&self, current: Option<&Row>, want: bool, sent: Option<bool>) -> &'static str {
        match current {
            None => "unknown",
            Some(now) if now.direct != want => "outstanding",
            Some(_) if self.direct == want => "skipped",
            Some(_) if sent == Some(true) => "applied",
            _ => "unknown",
        }
    }
}
pub fn overall(rows: &[Value]) -> &'static str {
    if rows.iter().any(|r| r["outcome"] == "unknown") {
        "uncertain"
    } else if rows.iter().any(|r| r["outcome"] == "outstanding") {
        "partial"
    } else {
        "verified"
    }
}
