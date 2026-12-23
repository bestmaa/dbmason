mod cancel;
mod register;
mod registration;
mod signal;
#[cfg(test)]
mod tests;
pub use registration::Registration;
pub use signal::Signal;
use std::{collections::HashMap, sync::Mutex};

#[derive(Clone, Copy, PartialEq)]
pub enum Stop {
    Cancelled,
    Timeout,
}

#[derive(Default)]
pub struct Jobs(Mutex<HashMap<String, Entry>>);

struct Entry {
    actor: i64,
    session: [u8; 32],
    engine: String,
    signal: Signal,
}
