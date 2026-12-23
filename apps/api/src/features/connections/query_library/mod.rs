mod command;
pub mod history;
mod item;
mod payload;
mod preferences;
mod service;
mod target;
mod vault;
use super::{Arc, Connection, Error, Reference, Result, Store, Value, json, read, storage};
pub use command::Command;
use command::{Kind, Save, Version};
use payload::Payload;
pub use service::execute;
use target::Target;
use vault::Vault;
pub use vault::preflight;

fn random_id() -> Result<String> {
    let mut random = [0u8; 16];
    getrandom::fill(&mut random).map_err(|_| Error::Store)?;
    Ok(hex::encode(random))
}

fn now(db: &Connection) -> Result<i64> {
    Ok(db.query_row("SELECT unixepoch()", [], |row| row.get(0))?)
}
