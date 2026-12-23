mod file;
mod format;
mod kind;
mod scope;
mod source;
#[cfg(test)]
mod tests;
mod validate;
use super::{Error, Operation, Output, Plan, Result, Value, browse, json, report};
pub use format::ExportFormat;
pub use kind::ExportKind;

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Export {
    pub format: ExportFormat,
    pub max_rows: usize,
    pub max_bytes: usize,
    #[serde(deserialize_with = "source::read")]
    pub source: Box<Operation>,
}

impl Export {
    pub fn operation(&self) -> &Operation {
        &self.source
    }
}
