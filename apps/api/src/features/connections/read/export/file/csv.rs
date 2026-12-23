mod encode;
mod quote;
use super::super::{Error, ExportKind, Result};

pub fn header(columns: &[String]) -> String {
    let fields = columns.iter().map(|name| quote::text(name)).collect::<Vec<_>>();
    format!("{}\r\n", fields.join(","))
}

pub fn row(row: &[Option<String>], kinds: &[ExportKind]) -> Result<String> {
    if row.len() != kinds.len() {
        return Err(Error::Invalid);
    }
    let fields = row
        .iter()
        .zip(kinds)
        .map(|(text, kind)| encode::cell(text.as_deref(), *kind))
        .collect::<Result<Vec<_>>>()?;
    Ok(format!("{}\r\n", fields.join(",")))
}
