mod apply;
mod columns;
mod load;
mod open;
mod params;
mod pin;
mod validate;
use super::super::super::read::{Plan, query_identifier};
use super::{Db, Error, Operation, Request, Result, Row, query_as};
use sqlx::AssertSqlSafe;

pub type Column = (String, i32, bool, bool, String, bool);
type Params<'a> = (Vec<&'a Option<String>>, Vec<String>, Vec<String>, Vec<String>);
pub struct Table {
    pub name: String,
    pub columns: Vec<Column>,
    pub keys: Vec<String>,
}
impl Table {
    fn lock_mode(request: &Request) -> &'static str {
        match (request.confirm.is_some(), request.operation) {
            (false, _) => "ACCESS SHARE",
            (true, Operation::Insert | Operation::Import) => "ROW EXCLUSIVE",
            _ => "SHARE ROW EXCLUSIVE",
        }
    }
}
use columns::quote;
