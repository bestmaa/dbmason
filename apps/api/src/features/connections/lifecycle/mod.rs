mod audit;
pub(super) mod plan;
mod request;
mod run;
mod validate;
use super::{Arc, Error, Reference, Result, Secret, Store, Value, json, mysql, network, postgresql, storage};
pub use request::{Change, Kind, Request};
pub use run::execute;
pub struct Context<'a> {
    pub stage: &'a audit::Stage,
    pub store: &'a Arc<Store>,
    pub secret: &'a Secret,
    pub ip: std::net::IpAddr,
    pub request: &'a Request,
    pub token: &'a str,
}
impl From<sqlx::Error> for Error {
    fn from(_: sqlx::Error) -> Self {
        Error::Remote
    }
}
