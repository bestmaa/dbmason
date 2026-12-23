use super::super::{
    Result,
    browse::Column,
    report::{Report, ReportFieldKind},
};
use super::{ExportKind, projection::kind};

impl ExportKind {
    pub fn report(report: &Report, columns: &[Vec<Column>]) -> Result<Vec<Self>> {
        report.check(columns)?;
        report
            .fields
            .iter()
            .map(|field| match field.kind {
                ReportFieldKind::Value => kind(&field.field.column, &columns[field.field.source]),
                ReportFieldKind::Day => Ok(Self::String),
                ReportFieldKind::Count | ReportFieldKind::Sum => Ok(Self::Number),
            })
            .collect()
    }
}
