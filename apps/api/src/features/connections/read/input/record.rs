use super::super::{Error, Result, object_name};
#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Record {
    pub schema: String,
    pub table: String,
    pub relation: String,
    pub columns: Vec<String>,
    pub values: Vec<Option<String>>,
    pub clipped: Vec<usize>,
}
mod validate;
