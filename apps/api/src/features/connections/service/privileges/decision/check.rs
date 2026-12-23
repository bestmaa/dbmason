mod result;
use super::{Operation, Value, json};
pub use result::{observed, render, single};
#[derive(serde::Serialize)]
pub struct Evidence {
    pub requirement: String,
    pub met: Option<bool>,
    pub source: String,
}
impl Evidence {
    pub fn new(label: impl Into<String>, met: Option<bool>, source: impl Into<String>) -> Self {
        Self { requirement: label.into(), met, source: source.into() }
    }
    pub fn unknown(reason: &str) -> Self {
        Self::new("Live catalog", None, reason)
    }
}
