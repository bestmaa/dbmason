pub(super) mod authorize;
pub mod batch;
mod change;
mod inspect;
pub mod mysql_batch;
pub mod profiles;
mod response;
mod review;
pub mod schemas;
use super::{
    Arc, Error, Reference, Result, Secret, Store, Value, json, lifecycle, mysql, network, postgresql, storage,
};
pub use change::{Change, Operation};
pub use review::run;
#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Request {
    pub connection: Reference,
    pub change: Change,
    pub confirm: Option<String>,
}
pub struct Inventory {
    pub current: Vec<String>,
    pub broader: Vec<String>,
    pub dependencies: Vec<String>,
    pub stamp: Value,
}
