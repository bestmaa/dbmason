#[cfg(test)]
mod tests;
use super::{Error, Result};
use std::{
    collections::HashMap,
    sync::{LazyLock, Mutex},
    time::{Duration, Instant},
};
type Pending = HashMap<String, (Instant, [u8; 32])>;
static PLANS: LazyLock<Mutex<Pending>> = LazyLock::new(Default::default);
pub fn review(digest: [u8; 32], proof: Option<&str>) -> Result<Option<String>> {
    let mut plans = PLANS.lock().map_err(|_| Error::Store)?;
    plans.retain(|_, (start, _)| start.elapsed() < Duration::from_secs(120));
    if let Some(token) = proof {
        let (_, expected) = plans.remove(token).ok_or(Error::Conflict)?;
        if digest != expected {
            return Err(Error::Conflict);
        }
        return Ok(None);
    }
    if plans.len() >= 256 {
        return Err(Error::Busy);
    }
    let mut bytes = [0; 32];
    getrandom::fill(&mut bytes).map_err(|_| Error::Store)?;
    let token = hex::encode(bytes);
    plans.insert(token.clone(), (Instant::now(), digest));
    Ok(Some(token))
}
