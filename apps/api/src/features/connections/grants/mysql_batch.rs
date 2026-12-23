mod audit;
mod model;
mod review;
mod validate;
use super::lifecycle::plan::confirmations;
use super::{Arc, Error, Operation, Reference, Result, Store, Value, authorize, json, mysql, network};
mod dispatch;
pub use dispatch::run;
pub use model::{Right, Scope, Step};
#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Request {
    pub connection: Reference,
    pub user: String,
    pub host: String,
    pub database: String,
    pub profile: Option<super::profiles::Binding>,
    pub steps: Vec<Step>,
    pub confirm: Option<String>,
}
pub struct Context<'a> {
    pub request: &'a Request,
    pub session: authorize::Session,
    pub ip: std::net::IpAddr,
    store: &'a Arc<Store>,
    token: &'a str,
}
