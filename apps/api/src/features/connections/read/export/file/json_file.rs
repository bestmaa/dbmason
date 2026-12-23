use super::super::{Error, ExportKind, Result};
use super::cell;

pub fn header(columns: &[String]) -> Result<String> {
    let columns = serde_json::to_string(columns).map_err(|_| Error::Invalid)?;
    Ok(format!("{{\"columns\":{columns},\"rows\":["))
}

pub fn row(row: &[Option<String>], kinds: &[ExportKind]) -> Result<String> {
    if row.len() != kinds.len() {
        return Err(Error::Invalid);
    }
    let values = row
        .iter()
        .zip(kinds)
        .map(|(text, kind)| cell::json(text.as_deref(), *kind))
        .collect::<Result<Vec<_>>>()?;
    Ok(format!("[{}]", values.join(",")))
}
