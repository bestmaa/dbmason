mod audit;
pub(super) mod browse;
mod dispatch;
mod history;
mod input;
pub(super) mod inspection;
mod output;
mod plan;
pub(super) mod report;
mod service;
mod stream;
use super::{Arc, Error, Reference, Result, Secret, Store, Value, json, mysql, network, postgresql, storage};
use crate::shared::App;
pub use audit::execute;
pub use input::Request;
pub(super) use input::validate_target;
pub(super) use input::{Completion, Explore, Level, Operation, Record};
pub(super) use output::Output;
pub(super) use plan::{Plan, identifier, object_name, query_identifier};
pub(super) use stream::StreamJob;
pub use stream::{start_query, stop_query};
pub(super) struct Session<'a> {
    pub request: &'a Request,
    pub admin: &'a Secret,
    pub reader: Secret,
    pub ip: std::net::IpAddr,
    pub plan: Option<Plan>,
}
