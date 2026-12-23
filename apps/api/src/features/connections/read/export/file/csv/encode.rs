use super::super::cell as typed;
use super::{ExportKind, Result, quote};

pub(super) fn cell(text: Option<&str>, kind: ExportKind) -> Result<String> {
    let Some(text) = text else { return Ok(String::new()) };
    match kind {
        ExportKind::String => Ok(quote::text(text)),
        ExportKind::Json => typed::native(text).map(quote::text),
        ExportKind::Number if typed::nonfinite(text) => Ok(quote::text(text)),
        ExportKind::Number => typed::number(text).map(str::to_owned),
        ExportKind::Boolean => typed::boolean(text).map(str::to_owned),
    }
}
