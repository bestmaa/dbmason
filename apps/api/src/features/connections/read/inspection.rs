mod attributes;
mod index;
mod link;
mod report;
use super::{Error, Output, Plan, Result, Value, browse::Column, json};
pub use attributes::Attribute;
pub use index::IndexPart;
pub use link::{Link, Pair};
#[derive(Default, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Report {
    kind: String,
    policy: String,
    columns_incomplete: bool,
    indexes: Vec<index::Index>,
    indexes_incomplete: bool,
    pub links: Vec<Link>,
    pub links_incomplete: bool,
}
pub fn contains(columns: &[Column], name: &str) -> bool {
    columns.iter().any(|col| col.0 == name)
}
