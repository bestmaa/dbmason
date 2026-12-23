use super::super::{
    Error, Plan, Report, ReportColumn, Result,
    browse::{Column, Kind},
};

impl Report {
    pub fn kind(&self, field: &ReportColumn, columns: &[Vec<Column>]) -> Result<Kind> {
        if !Plan::publishable(&field.column) || field.source >= self.sources.len() {
            return Err(Error::Forbidden);
        }
        let column = columns
            .get(field.source)
            .and_then(|fields| fields.iter().find(|c| c.0 == field.column))
            .ok_or(Error::Forbidden)?;
        Ok(Kind::from_type(&column.1))
    }
}
