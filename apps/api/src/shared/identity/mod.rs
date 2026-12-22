mod account;
mod action;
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
pub use action::Action;
use bootstrap::fresh;
use entropy::random;
pub use error::Error;
use factor::Vault;
pub use reply::Reply;
use rusqlite::Connection;
use std::sync::{Arc, Mutex};
type Result<T> = std::result::Result<T, Error>;
pub struct Store {
    db: Mutex<Connection>,
    vault: Vault,
    setup: Option<[u8; 32]>,
    capacity: Arc<tokio::sync::Semaphore>,
}
