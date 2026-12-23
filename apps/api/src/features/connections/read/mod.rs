mod audit;
mod dispatch;
mod input;
mod output;
mod plan;
mod service;
use super::{Arc, Error, Reference, Result, Secret, Store, Value, json, mysql, network, postgresql, storage};
use crate::shared::App;
pub use audit::execute;
pub(super) use input::Operation;
pub use input::Request;
pub(super) use output::Output;
pub(super) use plan::{Plan, identifier};
pub(super) struct Session<'a> {
    pub request: &'a Request,
    pub admin: &'a Secret,
    pub reader: Secret,
    pub ip: std::net::IpAddr,
    pub plan: Option<Plan>,
}
