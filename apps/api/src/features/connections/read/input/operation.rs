use super::super::export::Export;
use super::super::report::{Report, ReportSource};
use super::{Completion, Explore, window};
#[derive(serde::Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase", deny_unknown_fields)]
pub enum Operation {
    Catalog {},
    Completion(Completion),
    Confirm(super::Record),
    Page(window::Page),
    Search { page: window::Page, criteria: super::super::browse::Criteria },
    Cell(window::Cell),
    Explore(Explore),
    Inspect { schema: String, table: String },
    Related { schema: String, table: String, relation: String, offset: usize },
    Structure { schema: String, table: String },
    Relationships { schema: String, table: String },
    Rows { schema: String, table: String, limit: usize, offset: usize },
    Query { sql: String },
    Report(Report),
    ReportFields(ReportSource),
    Export(Export),
}
