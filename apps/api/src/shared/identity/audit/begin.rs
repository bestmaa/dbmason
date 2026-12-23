mod connection;
mod start;
use super::{Arc, Event, Instant, Reason, Result, Store, fingerprint, random};
impl Event {
    pub fn new(action: impl Into<String>, target: &str, engine: &str) -> Result<Self> {
        let engine = match engine {
            "mysql" | "postgresql" | "control" => engine,
            _ => "unknown",
        };
        Ok(Self {
            id: hex::encode(random::<16>()?),
            action: action.into(),
            target: fingerprint(target),
            engine: engine.into(),
            actor: 0,
            connection: None,
            start: Instant::now(),
            plan: None,
            export: None,
        })
    }
    pub fn link(&mut self, proof: &str) {
        self.plan = Some(fingerprint(proof));
    }
}
