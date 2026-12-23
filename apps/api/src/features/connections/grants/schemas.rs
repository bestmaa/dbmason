mod audit;
mod review;
mod validate;
use super::lifecycle::plan::confirmations;
use super::{Arc, Error, Reference, Result, Store, Value, authorize, json, network, postgresql};
pub use audit::run;
pub use review::Context;
pub type Ticket = (std::time::Instant, [u8; 32]);
#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Request {
    pub connection: Reference,
    pub database: String,
    pub after: Option<String>,
    pub create: Option<Create>,
    pub confirm: Option<String>,
}
#[derive(serde::Serialize, serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Create {
    pub name: String,
    pub owner: String,
}
