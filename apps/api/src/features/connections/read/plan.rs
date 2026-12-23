mod init;
mod names;
mod parse;
mod reference;
mod scope;
pub use names::{identifier, query_identifier};
pub use scope::{check as check_scope, check_schema, object_name};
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
