mod init;
mod parse;
mod reference;
mod scope;
pub use scope::object_name;
mod select;
#[cfg(test)]
mod tests;
mod validate;
mod window;
use super::{Error, Operation, Request, Result};
pub use window::Window;
pub struct Plan {
    pub criteria: Option<super::browse::Criteria>,
    pub window: Window,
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
