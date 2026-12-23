mod cursor;
mod field;
mod filter;
mod input;
mod order;
mod resolve;
#[cfg(test)]
mod tests;
mod validate;
use super::{Error, Plan, Result};
pub use field::{Field, Kind};
pub use input::{Criteria, Op};
#[derive(Clone)]
pub struct Term {
    pub field: Field,
    pub op: Op,
    pub value: String,
}
pub struct Search {
    pub fields: Vec<Field>,
    pub filters: Vec<Term>,
    pub order: Vec<(Field, bool)>,
    pub stable: bool,
    pub steps: Vec<Vec<Term>>,
}
pub type Column = (String, String, String, String);
