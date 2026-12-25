use super::{Duplicates, Operation, Reference, Row};
use serde::{Deserialize, Serialize};
#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Request {
    pub connection: Reference,
    pub database: String,
    pub schema: String,
    pub table: String,
    pub user: String,
    #[serde(skip_serializing)]
    pub password: String,
    pub operation: Operation,
    pub duplicates: Duplicates,
    pub rows: Vec<Row>,
    #[serde(skip_serializing)]
    pub confirm: Option<String>,
}
