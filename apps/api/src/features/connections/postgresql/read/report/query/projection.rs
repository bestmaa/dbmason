mod expression;
use super::Report;
use crate::features::connections::read::report::ReportFieldKind::{Day, Value};
pub use expression::column;

pub fn select(report: &Report) -> String {
    report
        .fields
        .iter()
        .map(|f| format!("pg_catalog.substr(({})::text,1,32769)", expression::field(f)))
        .collect::<Vec<_>>()
        .join(",")
}

pub fn group(report: &Report) -> String {
    let fields = report
        .fields
        .iter()
        .filter(|f| matches!(f.kind, Value | Day))
        .map(expression::field)
        .collect::<Vec<_>>();
    if report.aggregated() && !fields.is_empty() {
        format!(" GROUP BY {}", fields.join(","))
    } else {
        String::new()
    }
}
