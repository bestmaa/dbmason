use super::super::super::super::query::quote;
use crate::features::connections::read::report::{ReportColumn, ReportField, ReportFieldKind::*};

pub fn column(field: &ReportColumn) -> String {
    format!("s{}.{}", field.source, quote(&field.column))
}

pub fn field(field: &ReportField) -> String {
    let name = column(&field.field);
    match field.kind {
        Value => name,
        Day => format!("CAST({name} AS date)"),
        Count => format!("COUNT({name})"),
        Sum => format!("SUM({name})"),
    }
}
