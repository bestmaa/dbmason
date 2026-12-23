mod expression;
mod select;
use super::Report;
use crate::features::connections::read::report::ReportFieldKind::{Day, Value};
pub use expression::column;
pub use select::{clipped, select as render_select};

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
