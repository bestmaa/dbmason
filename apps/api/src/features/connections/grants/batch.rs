mod audit;
mod model;
mod review;
mod validate;
use super::lifecycle::plan::confirmations;
use super::{Arc, Error, Operation, Reference, Result, Store, Value, authorize, json, network, postgresql};
pub use audit::run;
pub use model::{Right, Scope, Step};
use std::net::IpAddr;
#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Request {
    pub connection: Reference,
    pub database: String,
    pub user: String,
    pub profile: Option<super::profiles::Binding>,
    pub steps: Vec<Step>,
    pub confirm: Option<String>,
    pub allow_create: bool,
}
pub struct Context<'a> {
    pub request: &'a Request,
    pub session: authorize::Session,
    pub ip: IpAddr,
    store: &'a Arc<Store>,
    token: &'a str,
}
