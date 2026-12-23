mod term;
use super::{Column, Report, Result};

pub fn render(report: &Report, columns: &[Vec<Column>]) -> Result<(String, Vec<String>)> {
    let mut args = Vec::new();
    let mut clauses = Vec::new();
    for filter in &report.filters {
        clauses.push(term::render(filter, report.kind(&filter.field, columns)?, &mut args)?);
    }
    let condition =
        if clauses.is_empty() { String::new() } else { format!(" WHERE {}", clauses.join(" AND ")) };
    Ok((condition, args))
}
