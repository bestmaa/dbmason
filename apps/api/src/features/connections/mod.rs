mod lifecycle;
mod model;
mod mysql;
mod network;
mod postgresql;
mod probe;
mod save;
mod service;
mod storage;

use crate::shared::identity::{Error, Store};
use model::{Destination, Endpoint, Profile, Reference, Secret};
use rusqlite::Connection;
use serde_json::{Value, json};
use std::sync::Arc;
type Result<T> = std::result::Result<T, Error>;
pub use model::Command;
pub use service::execute;
