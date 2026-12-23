mod check;
mod column;
mod field;
mod filter;
mod join;
mod names;
mod source;
#[cfg(test)]
mod tests;
mod validate;
use super::{Error, Plan, Result, browse, object_name};
pub use column::ReportColumn;
pub use field::{ReportField, ReportFieldKind};
pub use filter::{ReportFilter, ReportFilterOp};
pub use join::{ReportJoin, ReportJoinKind};
pub use source::ReportSource;

#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Report {
    pub sources: Vec<ReportSource>,
    pub joins: Vec<ReportJoin>,
    pub fields: Vec<ReportField>,
    pub filters: Vec<ReportFilter>,
    pub limit: usize,
}
