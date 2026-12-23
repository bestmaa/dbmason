use super::super::super::query::quote;
use super::Report;
use super::projection::column;
use crate::features::connections::read::report::{ReportJoinKind, ReportSource};

fn source(source: &ReportSource, index: usize) -> String {
    format!("ONLY {}.{} AS s{index}", quote(&source.schema), quote(&source.table))
}

pub fn render(report: &Report) -> String {
    let mut sql = source(&report.sources[0], 0);
    for join in &report.joins {
        let kind = match join.kind {
            ReportJoinKind::Inner => "INNER",
            ReportJoinKind::Left => "LEFT",
        };
        let table = source(&report.sources[join.right.source], join.right.source);
        sql.push_str(&format!(" {kind} JOIN {table} ON {} = {}", column(&join.left), column(&join.right)));
    }
    sql
}
