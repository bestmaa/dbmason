mod live;
mod validate;
use super::{Connection, Error, Reference, Result, read, storage};
use serde::{Deserialize, Serialize};

#[derive(Clone, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Target {
    pub connection: Reference,
    pub engine: String,
    pub database: String,
    pub user: String,
    #[serde(deserialize_with = "super::command::nullable")]
    pub host: Option<String>,
}
