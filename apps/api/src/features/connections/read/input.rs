mod operation;
mod record;
pub use operation::Operation;
pub use record::Record;
mod action;
mod completion;
mod explore;
mod level;
pub(super) mod window;
pub use completion::Completion;
pub use explore::Explore;
pub use level::Level;
mod protected;
mod validate;
use super::Reference;
pub use validate::target as validate_target;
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
mod metadata;
