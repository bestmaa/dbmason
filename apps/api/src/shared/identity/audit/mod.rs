mod append;
mod begin;
mod export;
mod finish;
mod identity;
mod local;
mod review;
#[cfg(test)]
mod tests;
mod verdict;
use super::{Action, Arc, Connection, Error, Reply, Result, Store, policy, random};
use export::ExportStats;
use openssl::sha::sha256;
pub use review::page;
use std::time::Instant;
pub use verdict::Reason;

pub struct Event {
    id: String,
    action: String,
    target: String,
    engine: String,
    actor: i64,
    connection: Option<i64>,
    start: Instant,
    plan: Option<String>,
    export: Option<ExportStats>,
}
pub fn fingerprint(value: &str) -> String {
    hex::encode(sha256(value.as_bytes()))
}
