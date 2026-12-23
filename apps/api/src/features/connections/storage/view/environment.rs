use std::{collections::HashMap, sync::LazyLock};
static LABELS: LazyLock<HashMap<String, String>> = LazyLock::new(|| {
    std::env::var("DBMASON_ENVIRONMENTS").ok().and_then(|v| serde_json::from_str(&v).ok()).unwrap_or_default()
});
pub fn name(revision: &str) -> &'static str {
    match LABELS.get(revision).map(String::as_str) {
        Some(label @ ("production" | "staging" | "development" | "test")) => label,
        _ => "unknown",
    }
}
