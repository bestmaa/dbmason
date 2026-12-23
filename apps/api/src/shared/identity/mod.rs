mod account;
mod action;
mod audit;
mod bootstrap;
mod dispatch;
mod entropy;
mod error;
mod factor;
mod open;
mod password;
mod policy;
mod proof;
mod reply;
mod transaction;
pub use self::{action::Action, error::Error, reply::Reply};
use self::{bootstrap::fresh, entropy::random};
pub use audit::{Event, Reason, page};
use factor::Vault;
use rusqlite::Connection;
use std::sync::{Arc, Mutex};
type Result<T> = std::result::Result<T, Error>;
pub type Preflight = fn(&Connection) -> Result<()>;
pub struct Store {
    db: Mutex<Connection>,
    vault: Vault,
    setup: Option<[u8; 32]>,
    capacity: Arc<tokio::sync::Semaphore>,
}
