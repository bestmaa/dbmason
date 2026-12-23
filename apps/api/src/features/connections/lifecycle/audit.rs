#[cfg(test)]
mod tests;
use super::{Result, Value};
use crate::shared::identity::{Event, Reason};
use std::sync::atomic::{AtomicU8, Ordering::Relaxed};
#[derive(Default)]
pub struct Stage(AtomicU8);
impl Stage {
    pub fn dispatched(&self) {
        self.0.store(1, Relaxed);
    }
    pub fn applied(&self) {
        self.0.store(2, Relaxed);
    }
    pub fn reason(&self, event: &mut Event, result: &Result<Value>) -> Reason {
        match result {
            Ok(data) if data["status"] == "verified" => Reason::Verified,
            Ok(data) if data["proof"].is_string() => {
                event.link(data["proof"].as_str().unwrap_or_default());
                Reason::Preview
            }
            Ok(_) => Reason::Blocked,
            Err(_) if self.0.load(Relaxed) == 2 => Reason::Partial,
            Err(_) if self.0.load(Relaxed) == 1 => Reason::Uncertain,
            Err(_) => Reason::from_result(result),
        }
    }
}
