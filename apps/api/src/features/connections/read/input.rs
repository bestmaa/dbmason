mod action;
mod protected;
mod validate;
use super::Reference;
#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Request {
    pub connection: Reference,
    pub database: String,
    pub user: String,
    pub host: Option<String>,
    pub password: String,
    pub operation: Operation,
}
#[derive(serde::Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase", deny_unknown_fields)]
pub enum Operation {
    Catalog {},
    Structure { schema: String, table: String },
    Relationships { schema: String, table: String },
    Rows { schema: String, table: String, limit: usize, offset: usize },
    Query { sql: String },
}
fn valid_host(s: &str) -> bool {
    s == "%"
        || s.parse::<std::net::IpAddr>().is_ok()
        || (s.len() <= 255 && s.split('.').all(super::identifier))
}
