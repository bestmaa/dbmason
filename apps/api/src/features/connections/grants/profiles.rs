mod catalog;
mod fields;
mod plan;
mod verify;
use super::{Arc, Error, Reference, Result, Store, Value, json, storage};
pub use catalog::list;
use rusqlite::Connection;
#[derive(serde::Serialize, serde::Deserialize, Clone)]
#[serde(deny_unknown_fields)]
pub struct Binding {
    key: String,
    revision: String,
    schema: String,
    table: String,
    sequence: String,
    creator: String,
}
type Rights = Vec<(&'static str, &'static str)>;
#[derive(serde::Serialize)]
struct Profile {
    key: String,
    name: String,
    kind: String,
    revision: String,
    rights: Rights,
}
pub use verify::check;
