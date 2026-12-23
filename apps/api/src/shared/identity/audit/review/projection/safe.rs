use super::super::super::ExportStats;
use super::Reason;
#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Metadata {
    pub engine: String,
    pub plan: Option<String>,
    pub reason: Reason,
    pub export: Option<ExportStats>,
}
pub fn hex(s: &str, len: usize) -> bool {
    s.len() == len && s.bytes().all(|b| b.is_ascii_hexdigit())
}
pub fn metadata(s: &str) -> Option<Metadata> {
    let m: Metadata = serde_json::from_str(s).ok()?;
    if !matches!(m.engine.as_str(), "control" | "unknown" | "postgresql" | "mysql")
        || m.plan.as_ref().is_some_and(|id| !hex(id, 64))
        || m.export.as_ref().is_some_and(|stats| !stats.valid())
    {
        return None;
    }
    Some(m)
}
mod actions;
pub use actions::action;
