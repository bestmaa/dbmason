mod parse;
mod scope;
pub use scope::object_name;
mod select;
#[cfg(test)]
mod tests;
mod validate;
use super::{Error, Operation, Request, Result};
pub struct Plan {
    pub schema: String,
    pub table: String,
    pub columns: Vec<String>,
    pub limit: usize,
    pub offset: usize,
    pub order: Option<(String, bool)>,
    pub filter: Option<(String, i64)>,
}
pub fn identifier(value: &str) -> bool {
    !value.is_empty()
        && value.len() <= 64
        && value.bytes().all(|b| b.is_ascii_alphanumeric() || b"_-".contains(&b))
}
impl Plan {
    fn new(schema: String, table: String) -> Self {
        Self { schema, table, columns: vec![], limit: 200, offset: 0, order: None, filter: None }
    }
}
