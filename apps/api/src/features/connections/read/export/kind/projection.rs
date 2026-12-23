use super::super::{Error, Plan, Result, browse::Column};
use super::ExportKind;

impl ExportKind {
    pub fn projection(names: &[String], columns: &[Column]) -> Result<Vec<Self>> {
        names.iter().map(|name| kind(name, columns)).collect()
    }
}

pub(super) fn kind(name: &str, columns: &[Column]) -> Result<ExportKind> {
    if !Plan::publishable(name) {
        return Err(Error::Forbidden);
    }
    let column = columns.iter().find(|column| column.0 == name).ok_or(Error::Forbidden)?;
    Ok(ExportKind::from_type(&column.1))
}
