mod validate;
use super::super::{Error, ExportKind, Result};
pub use validate::{boolean, native, nonfinite, number};

pub fn json(text: Option<&str>, kind: ExportKind) -> Result<String> {
    let Some(text) = text else { return Ok("null".into()) };
    match kind {
        ExportKind::String => escaped(text),
        ExportKind::Number if nonfinite(text) => escaped(text),
        ExportKind::Number => number(text).map(str::to_owned),
        ExportKind::Boolean => boolean(text).map(str::to_owned),
        ExportKind::Json => native(text).map(str::to_owned),
    }
}

fn escaped(text: &str) -> Result<String> {
    serde_json::to_string(text).map_err(|_| Error::Invalid)
}
